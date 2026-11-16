import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

class PointsHistoryItem {
  final String title;
  final int points;
  final DateTime date;
  final String type; // 'request', 'report', 'streak', 'bonus'

  PointsHistoryItem({
    required this.title,
    required this.points,
    required this.date,
    required this.type,
  });

  Map<String, dynamic> toJson() => {
    'title': title,
    'points': points,
    'date': date.toIso8601String(),
    'type': type,
  };

  factory PointsHistoryItem.fromJson(Map<String, dynamic> json) {
    return PointsHistoryItem(
      title: json['title']?.toString() ?? 'Eco Activity',
      points: int.tryParse(json['points']?.toString() ?? '0') ?? 0,
      date: json['date'] != null 
          ? DateTime.tryParse(json['date'].toString()) ?? DateTime.now()
          : DateTime.now(),
      type: json['type']?.toString() ?? 'bonus',
    );
  }
}

class EcoPointsService {
  static final ValueNotifier<int> totalPoints = ValueNotifier<int>(0);
  static final ValueNotifier<int> streakDays = ValueNotifier<int>(0);
  static final ValueNotifier<List<PointsHistoryItem>> history = ValueNotifier<List<PointsHistoryItem>>([]);
  static final ValueNotifier<List<String>> badges = ValueNotifier<List<String>>([]);

  static DateTime? _lastActivityDate;
  static bool _initialized = false;

  /// Initialize and fetch real points from Supabase
  static Future<void> init() async {
    if (_initialized) return;
    _initialized = true;
    await fetchPoints();
  }

  /// Fetch user points and streak from Supabase eco_points table
  static Future<void> fetchPoints() async {
    try {
      final user = Supabase.instance.client.auth.currentUser;
      final email = user?.email ?? 'citizen@ecomate.com';
      String? citizenId;

      // 1. Resolve citizen_id from users table if available
      try {
        final uRes = await Supabase.instance.client
            .from('users')
            .select('id, eco_points')
            .eq('email', email)
            .maybeSingle();
        if (uRes != null) {
          citizenId = uRes['id']?.toString();
          if (uRes['eco_points'] != null) {
            final uPts = int.tryParse(uRes['eco_points'].toString()) ?? 0;
            if (uPts > 0) totalPoints.value = uPts;
          }
        }
      } catch (_) {}

      // 2. Fetch from eco_points table (supporting both user_email and citizen_id schemas)
      Map<String, dynamic>? res;
      try {
        res = await Supabase.instance.client
            .from('eco_points')
            .select('*')
            .eq('user_email', email)
            .maybeSingle();
      } catch (_) {
        // Fallback: If user_email column does not exist yet in live table, query by citizen_id
        if (citizenId != null) {
          try {
            res = await Supabase.instance.client
                .from('eco_points')
                .select('*')
                .eq('citizen_id', citizenId)
                .maybeSingle();
          } catch (_) {}
        }
      }

      if (res != null) {
        // Detect and clean up any leftover mock data from initial seeding
        final rawHistory = res['history'] as List? ?? [];
        final hasMockData = (res['points'] == 125 || res['points'] == '125') &&
            rawHistory.any((h) => h.toString().contains('Joined EcoMate Community'));

        if (hasMockData) {
          // Reset mock data to clean real user state in database
          try {
            await Supabase.instance.client.from('eco_points').update({
              'points': 0,
              'history': [],
            }).eq(res.containsKey('user_email') ? 'user_email' : 'id', res.containsKey('user_email') ? email : res['id']);
          } catch (_) {}

          totalPoints.value = 0;
          streakDays.value = 0;
          history.value = [];
          badges.value = [];
          _lastActivityDate = null;
          return;
        }

        totalPoints.value = int.tryParse(res['points']?.toString() ?? '0') ?? totalPoints.value;
        int dbStreak = int.tryParse(res['streak_days']?.toString() ?? '0') ?? 0;

        if (res['last_activity_date'] != null) {
          final parsedDate = DateTime.tryParse(res['last_activity_date'].toString());
          if (parsedDate != null) {
            _lastActivityDate = DateTime(parsedDate.year, parsedDate.month, parsedDate.day);
            final now = DateTime.now();
            final today = DateTime(now.year, now.month, now.day);
            final diffDays = today.difference(_lastActivityDate!).inDays;

            // If more than 1 day has passed without activity, streak is broken / reset
            if (diffDays > 1) {
              dbStreak = 0;
            }
          }
        }

        streakDays.value = dbStreak;

        if (res['history'] != null) {
          final rawList = res['history'] as List;
          history.value = rawList
              .map((item) => PointsHistoryItem.fromJson(item as Map<String, dynamic>))
              .toList();
        }

        if (res['badges'] != null) {
          final rawBadges = res['badges'] as List;
          badges.value = rawBadges.map((b) => b.toString()).toList();
        }
      }
    } catch (e) {
      debugPrint('EcoPointsService fetch note: $e');
    }
  }

  static Future<void> _createCleanRecord(String email) async {
    try {
      await Supabase.instance.client.from('eco_points').insert([{
        'user_email': email,
        'user_name': 'Citizen',
        'points': 0,
        'streak_days': 0,
        'last_activity_date': null,
        'badges': [],
        'history': [],
      }]);
    } catch (_) {}
  }

  /// Award points for Request or Report with continuous Streak calculation
  /// Day 1..6: 5 points daily streak bonus
  /// Day 7 (and every 7th day): 10 points streak bonus
  /// Missed days: Streak resets to 1 (+5 pts)
  static Future<int> awardPoints({
    required String activityTitle,
    required int basePoints,
    required String type, // 'request' or 'report'
  }) async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final todayStr = '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';

    int currentStreak = streakDays.value;
    int newStreak = 1;
    int streakBonus = 5; // Day 1 default: 5 pts

    if (_lastActivityDate != null) {
      final diffDays = today.difference(_lastActivityDate!).inDays;

      if (diffDays == 0) {
        // Activity already performed today: keep current streak, 0 additional streak bonus
        newStreak = currentStreak > 0 ? currentStreak : 1;
        streakBonus = 0;
      } else if (diffDays == 1) {
        // Consecutive calendar day: Streak continues!
        newStreak = (currentStreak > 0 ? currentStreak : 0) + 1;
        // 7th day (and every multiple of 7): 10 points bonus, otherwise 5 points
        if (newStreak % 7 == 0) {
          streakBonus = 10;
        } else {
          streakBonus = 5;
        }
      } else {
        // Missed one or more days: STREAK RESETS to Day 1!
        newStreak = 1;
        streakBonus = 5;
      }
    } else {
      // First activity ever: Day 1 streak
      newStreak = 1;
      streakBonus = 5;
    }

    _lastActivityDate = today;

    final totalEarned = basePoints + streakBonus;
    final newPoints = totalPoints.value + totalEarned;

    // Update reactive notifiers immediately
    totalPoints.value = newPoints;
    streakDays.value = newStreak;

    final newHistoryItem = PointsHistoryItem(
      title: activityTitle,
      points: totalEarned,
      date: now,
      type: type,
    );

    final currentHistory = List<PointsHistoryItem>.from(history.value);
    currentHistory.insert(0, newHistoryItem);
    history.value = currentHistory;

    // Check for earned badges
    final currentBadges = List<String>.from(badges.value);
    if (!currentBadges.contains('🌱 First Step')) {
      currentBadges.add('🌱 First Step');
    }
    if (newStreak >= 7 && !currentBadges.contains('🔥 7-Day Streak Master')) {
      currentBadges.add('🔥 7-Day Streak Master');
    } else if (newStreak >= 3 && !currentBadges.contains('🔥 3-Day Active Streak')) {
      currentBadges.add('🔥 3-Day Active Streak');
    }
    if (type == 'request' && !currentBadges.contains('🚛 Clean Community Organizer')) {
      currentBadges.add('🚛 Clean Community Organizer');
    }
    if (type == 'report' && !currentBadges.contains('🛡️ Environmental Guardian')) {
      currentBadges.add('🛡️ Environmental Guardian');
    }
    badges.value = currentBadges;

    // Sync to Supabase (resilient to both column structures)
    try {
      final user = Supabase.instance.client.auth.currentUser;
      final email = user?.email ?? 'citizen@ecomate.com';

      // 1. Try upsert with user_email
      try {
        await Supabase.instance.client.from('eco_points').upsert({
          'user_email': email,
          'points': newPoints,
          'streak_days': newStreak,
          'last_activity_date': todayStr,
          'badges': currentBadges,
          'history': currentHistory.take(30).map((h) => h.toJson()).toList(),
          'updated_at': now.toIso8601String(),
        }, onConflict: 'user_email');
      } catch (_) {
        // 2. Fallback: Update by citizen_id and update users.eco_points directly
        try {
          final uRes = await Supabase.instance.client
              .from('users')
              .select('id')
              .eq('email', email)
              .maybeSingle();

          if (uRes != null) {
            final cId = uRes['id'];
            await Supabase.instance.client
                .from('users')
                .update({'eco_points': newPoints})
                .eq('id', cId);

            await Supabase.instance.client.from('eco_points').upsert({
              'citizen_id': cId,
              'points': newPoints,
              'history': currentHistory.take(30).map((h) => h.toJson()).toList(),
              'updated_at': now.toIso8601String(),
            });
          }
        } catch (_) {}
      }
    } catch (e) {
      debugPrint('EcoPointsService award sync error: $e');
    }

    return totalEarned;
  }
}
