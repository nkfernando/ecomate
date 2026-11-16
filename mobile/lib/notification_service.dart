import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'schedule_calendar_screen.dart';
import 'news_feed_screen.dart';
import 'routes_map_screen.dart';
import 'history_screen.dart';

class AppNotification {
  final String id;
  final String title;
  final String message;
  final String type; // 'schedule', 'news', 'truck', 'system', 'alert'
  bool isRead;
  final DateTime createdAt;

  AppNotification({
    required this.id,
    required this.title,
    required this.message,
    required this.type,
    required this.isRead,
    required this.createdAt,
  });

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    return AppNotification(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      message: json['message']?.toString() ?? '',
      type: json['type']?.toString() ?? 'info',
      isRead: json['is_read'] == true,
      createdAt: json['created_at'] != null
          ? DateTime.tryParse(json['created_at'].toString()) ?? DateTime.now()
          : DateTime.now(),
    );
  }
}

class NotificationService {
  static final ValueNotifier<List<AppNotification>> notifications =
      ValueNotifier<List<AppNotification>>([]);

  static final ValueNotifier<int> unreadCount = ValueNotifier<int>(2);

  static RealtimeChannel? _channel;
  static bool _initialized = false;
  static BuildContext? _globalContext;

  /// Register current active context to allow in-app push banners to display
  static void registerContext(BuildContext context) {
    _globalContext = context;
  }

  /// Initialize notification service and realtime listener
  static void init() {
    if (_initialized) return;
    _initialized = true;

    _fetchNotifications();
    _setupRealtime();

    // Polling fallback every 4 seconds to guarantee updates even if WebSocket lags
    Timer.periodic(const Duration(seconds: 4), (timer) {
      _fetchNotifications(silent: true);
    });
  }

  /// Fetch notifications from Supabase
  static Future<void> _fetchNotifications({bool silent = false}) async {
    try {
      final res = await Supabase.instance.client
          .from('notifications')
          .select('*')
          .order('created_at', ascending: false);

      if (res.isNotEmpty) {
        final list = (res as List)
            .map((row) => AppNotification.fromJson(row as Map<String, dynamic>))
            .toList();

        notifications.value = list;
        final unread = list.where((n) => !n.isRead).length;
        unreadCount.value = unread;
      } else if (!silent && notifications.value.isEmpty) {
        _seedInitialNotifications();
      }
    } catch (e) {
      if (!silent && notifications.value.isEmpty) {
        _seedInitialNotifications();
      }
    }
  }

  /// Initial fallback notifications so bell icon always has live context
  static void _seedInitialNotifications() {
    final now = DateTime.now();
    final list = [
      AppNotification(
        id: 'seed-notif-1',
        title: 'Municipal Notice',
        message: 'Gampaha Municipal Council collection routes & live tracking are now active.',
        type: 'news',
        isRead: false,
        createdAt: now.subtract(const Duration(minutes: 10)),
      ),
      AppNotification(
        id: 'seed-notif-2',
        title: 'Collection Calendar Update',
        message: 'Check your division collection schedule in the new calendar.',
        type: 'schedule',
        isRead: false,
        createdAt: now.subtract(const Duration(hours: 1)),
      ),
      AppNotification(
        id: 'seed-notif-3',
        title: 'Welcome to EcoMate',
        message: 'Connected to Gampaha Municipal Council Solid Waste Management System.',
        type: 'system',
        isRead: true,
        createdAt: now.subtract(const Duration(days: 1)),
      ),
    ];

    notifications.value = list;
    unreadCount.value = list.where((n) => !n.isRead).length;
  }

  /// Subscribe to realtime events on 'notifications'
  static void _setupRealtime() {
    try {
      _channel = Supabase.instance.client
          .channel('public:notifications-broadcast')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'notifications',
            callback: (payload) {
              _fetchNotifications(silent: true);

              // If a new notification was inserted, trigger the in-app push banner!
              if (payload.eventType == PostgresChangeEvent.insert &&
                  payload.newRecord.isNotEmpty) {
                final notif = AppNotification.fromJson(payload.newRecord);
                if (_globalContext != null) {
                  showInAppPushBanner(_globalContext!, notif);
                }
              }
            },
          )
          .subscribe();
    } catch (_) {}
  }

  /// Mark single notification as read
  static Future<void> markAsRead(String id) async {
    final current = List<AppNotification>.from(notifications.value);
    for (var n in current) {
      if (n.id == id) {
        n.isRead = true;
      }
    }
    notifications.value = current;
    unreadCount.value = current.where((n) => !n.isRead).length;

    try {
      await Supabase.instance.client
          .from('notifications')
          .update({'is_read': true})
          .eq('id', id);
    } catch (_) {}
  }

  /// Mark all notifications as read
  static Future<void> markAllAsRead() async {
    final current = List<AppNotification>.from(notifications.value);
    for (var n in current) {
      n.isRead = true;
    }
    notifications.value = current;
    unreadCount.value = 0;

    try {
      await Supabase.instance.client
          .from('notifications')
          .update({'is_read': true})
          .neq('is_read', true);
    } catch (_) {}
  }

  /// Display an animated iOS/App-style in-app push notification banner
  static void showInAppPushBanner(BuildContext context, AppNotification notif) {
    final overlay = Overlay.maybeOf(context);
    if (overlay == null) return;

    late OverlayEntry entry;
    final animController = AnimationController(
      vsync: overlay,
      duration: const Duration(milliseconds: 380),
    );

    final slideAnim = Tween<Offset>(
      begin: const Offset(0, -1.2),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: animController, curve: Curves.easeOutBack));

    final fadeAnim = CurvedAnimation(parent: animController, curve: Curves.easeIn);

    void dismissBanner() {
      if (entry.mounted) {
        animController.reverse().then((_) {
          if (entry.mounted) {
            entry.remove();
          }
          animController.dispose();
        });
      }
    }

    entry = OverlayEntry(
      builder: (ctx) {
        return Positioned(
          top: MediaQuery.of(ctx).padding.top + 8,
          left: 16,
          right: 16,
          child: Material(
            color: Colors.transparent,
            child: SlideTransition(
              position: slideAnim,
              child: FadeTransition(
                opacity: fadeAnim,
                child: GestureDetector(
                  onTap: () {
                    dismissBanner();
                    markAsRead(notif.id);

                    // Navigate to target feature
                    if (notif.type == 'schedule') {
                      DateTime? targetDate;
                      final match = RegExp(r'\b\d{4}-\d{2}-\d{2}\b').firstMatch(notif.message);
                      if (match != null) {
                        targetDate = DateTime.tryParse(match.group(0)!);
                      }
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => ScheduleCalendarScreen(isStandalone: true, initialDate: targetDate),
                        ),
                      );
                    } else if (notif.type == 'news') {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const NewsFeedScreen(isStandalone: true),
                        ),
                      );
                    } else if (notif.type == 'truck') {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const RoutesMapScreen(isStandalone: true),
                        ),
                      );
                    } else if (notif.type == 'request' || notif.type == 'report') {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (_) => const HistoryScreen(isStandalone: true),
                        ),
                      );
                    }
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(color: const Color(0xFF10B981), width: 1.5),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF0D7C4D).withOpacity(0.18),
                          blurRadius: 20,
                          offset: const Offset(0, 8),
                        ),
                        BoxShadow(
                          color: Colors.black.withOpacity(0.06),
                          blurRadius: 10,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        // Left type icon
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              colors: [Color(0xFF10B981), Color(0xFF0D7C4D)],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Icon(
                            notif.type == 'schedule'
                                ? Icons.calendar_month_rounded
                                : notif.type == 'news'
                                    ? Icons.campaign_rounded
                                    : notif.type == 'truck'
                                        ? Icons.local_shipping_outlined
                                        : Icons.notifications_active_rounded,
                            color: Colors.white,
                            size: 24,
                          ),
                        ),
                        const SizedBox(width: 12),

                        // Text Content
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: const [
                                      Text(
                                        'EcoMate',
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                          color: Color(0xFF0D7C4D),
                                        ),
                                      ),
                                      SizedBox(width: 6),
                                      Text(
                                        '• Just now',
                                        style: TextStyle(
                                          fontSize: 11,
                                          color: Color(0xFF6B7280),
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ],
                                  ),
                                  Container(
                                    width: 7,
                                    height: 7,
                                    decoration: const BoxDecoration(
                                      color: Color(0xFFEF4444),
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 3),
                              Text(
                                notif.title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFF111827),
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                notif.message,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  color: Color(0xFF4B5563),
                                  height: 1.3,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 6),

                        // Close button
                        GestureDetector(
                          onTap: dismissBanner,
                          child: Container(
                            padding: const EdgeInsets.all(4),
                            child: const Icon(
                              Icons.close_rounded,
                              size: 18,
                              color: Color(0xFF9CA3AF),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );

    overlay.insert(entry);
    animController.forward();

    // Auto dismiss after 4.5 seconds
    Timer(const Duration(milliseconds: 4500), () {
      dismissBanner();
    });
  }
}
