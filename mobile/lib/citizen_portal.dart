import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'main.dart'; // To access MyApp.of(context).translate
import 'profile_screen.dart';
import 'routes_map_screen.dart';
import 'schedule_calendar_screen.dart';
import 'news_feed_screen.dart';
import 'notifications_screen.dart';
import 'notification_service.dart';
import 'request_report_screen.dart';
import 'history_screen.dart';
import 'eco_points_service.dart';

// ───────────────────────── Design tokens ─────────────────────────
class _C {
  static const bg = Color(0xFFF6FAF9);
  static const ink = Color(0xFF12263F);
  static const muted = Color(0xFF6B7A8C);
  static const green = Color(0xFF12A05C);
  static const greenDark = Color(0xFF0B6B4A);
  static const greenSoft = Color(0xFFDDF5E8);
}

class CitizenPortal extends StatefulWidget {
  const CitizenPortal({super.key});

  @override
  State<CitizenPortal> createState() => _CitizenPortalState();
}

class _CitizenPortalState extends State<CitizenPortal> {
  bool _isLoading = true;
  String _firstName = 'Citizen';
  String _fullName = '';
  int _points = 0;
  int _activeReports = 0;
  int _resolvedReports = 0;
  int _navIndex = 0;
  int _unreadNotifCount = 0;
  List<NewsArticle> _liveNews = [];
  RealtimeChannel? _notifChannel;
  RealtimeChannel? _newsPortalChannel;

  @override
  void initState() {
    super.initState();
    NotificationService.init();
    EcoPointsService.init();
    _fetchUserData();
    _fetchUnreadNotifCount();
    _fetchLiveNews();
    _setupPortalRealtime();
  }

  @override
  void dispose() {
    if (_notifChannel != null) {
      Supabase.instance.client.removeChannel(_notifChannel!);
    }
    if (_newsPortalChannel != null) {
      Supabase.instance.client.removeChannel(_newsPortalChannel!);
    }
    super.dispose();
  }

  Future<void> _fetchUnreadNotifCount() async {
    try {
      final res = await Supabase.instance.client
          .from('notifications')
          .select('id')
          .eq('is_read', false);
      if (mounted) {
        setState(() {
          _unreadNotifCount = (res as List).length;
        });
      }
    } catch (_) {}
  }

  Future<void> _fetchLiveNews() async {
    try {
      final res = await Supabase.instance.client
          .from('news')
          .select('*')
          .order('created_at', ascending: false)
          .limit(5);
      if (mounted && res.isNotEmpty) {
        setState(() {
          _liveNews = (res as List)
              .map((row) => NewsArticle.fromJson(row as Map<String, dynamic>))
              .toList();
        });
      }
    } catch (_) {}
  }

  void _setupPortalRealtime() {
    try {
      _notifChannel = Supabase.instance.client
          .channel('public:portal-notifs')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'notifications',
            callback: (_) => _fetchUnreadNotifCount(),
          )
          .subscribe();

      _newsPortalChannel = Supabase.instance.client
          .channel('public:portal-news')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'news',
            callback: (_) => _fetchLiveNews(),
          )
          .subscribe();
    } catch (_) {}
  }

  Future<void> _fetchUserData() async {
    try {
      final client = Supabase.instance.client;
      final user = client.auth.currentUser;
      if (user == null) return;

      final userRes = await client
          .from('users')
          .select()
          .eq('email', user.email ?? '')
          .maybeSingle();

      if (userRes != null) {
        final name = (userRes['name'] as String?) ?? 'Citizen';
        _fullName = name;
        _firstName = name.trim().split(' ').first;
        final dbId = userRes['id'];
        _points = (userRes['eco_points'] as int?) ?? 0;

        try {
          final active = await client
              .from('requests')
              .select('id')
              .eq('citizen_id', dbId)
              .inFilter('status', ['Open', 'In Progress']);
          _activeReports = (active as List).length;

          final resolved = await client
              .from('requests')
              .select('id')
              .eq('citizen_id', dbId)
              .eq('status', 'Resolved');
          _resolvedReports = (resolved as List).length;
        } catch (_) {
          try {
            final active = await client
                .from('service_requests')
                .select('id')
                .eq('citizen_id', dbId)
                .inFilter('status', ['Open', 'In Progress']);
            _activeReports = (active as List).length;

            final resolved = await client
                .from('service_requests')
                .select('id')
                .eq('citizen_id', dbId)
                .eq('status', 'Resolved');
            _resolvedReports = (resolved as List).length;
          } catch (_) {
            _activeReports = 0;
            _resolvedReports = 0;
          }
        }
      } else {
        final metaName = user.userMetadata?['full_name'] ?? user.userMetadata?['name'];
        if (metaName != null && metaName.toString().isNotEmpty) {
          _fullName = metaName.toString();
          _firstName = _fullName.trim().split(' ').first;
        } else if (user.email != null) {
          _fullName = user.email!.split('@').first;
          _firstName = _fullName;
        }
      }
    } catch (e) {
      debugPrint('Error fetching data: $e');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  String _formatNumber(int n) {
    final s = n.toString();
    final buf = StringBuffer();
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) buf.write(',');
      buf.write(s[i]);
    }
    return buf.toString();
  }

  // ───────────────────────── Build ─────────────────────────
  @override
  Widget build(BuildContext context) {
    NotificationService.registerContext(context);
    final t = MyApp.of(context).translate;
    return Scaffold(
      backgroundColor: _C.bg,
      extendBody: true,
      body: _navIndex == 4
          ? const HistoryScreen(isStandalone: false)
          : _navIndex == 3
              ? const RequestReportScreen(isStandalone: false)
              : _navIndex == 2
                  ? const RoutesMapScreen(isStandalone: false)
                  : _navIndex == 1
                      ? const ScheduleCalendarScreen(isStandalone: false)
                      : Stack(
              children: [
                const Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 340,
                  child: _HeaderBackground(),
                ),
                SafeArea(
                  bottom: false,
                  child: _isLoading
                      ? const Center(
                          child: CircularProgressIndicator(color: _C.green))
                      : SingleChildScrollView(
                          physics: const BouncingScrollPhysics(),
                          padding: const EdgeInsets.only(bottom: 120),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              _buildHeader(),
                              const SizedBox(height: 14),
                              _buildProfileSection(),
                              const SizedBox(height: 22),
                              _buildPointsAndReportCard(),
                              const SizedBox(height: 30),
                              _buildSectionTitle(
                                  Icons.grid_view_rounded, t('services')),
                              const SizedBox(height: 14),
                              _buildServicesGrid(),
                              const SizedBox(height: 28),
                              _buildSectionTitle(
                                Icons.campaign_rounded,
                                t('news_feed_title'),
                                t('see_all'),
                                () {
                                  Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                        builder: (_) => const NewsFeedScreen(isStandalone: true)),
                                  );
                                },
                              ),
                              const SizedBox(height: 14),
                              _buildNoticesList(),
                            ],
                          ),
                        ),
                ),
              ],
            ),
      bottomNavigationBar: _buildBottomBar(),
    );
  }

  // ───────────────────────── Header ─────────────────────────
  Widget _buildHeader() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          SvgPicture.asset(
            'assets/logo.svg',
            height: 64,
            placeholderBuilder: (_) => const SizedBox(height: 64, width: 120),
          ),
          Row(
            children: [
              Container(
                height: 52,
                padding: const EdgeInsets.symmetric(horizontal: 10),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withOpacity(0.08),
                      blurRadius: 16,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: MyApp.of(context).currentLocale,
                    icon: const Icon(Icons.language, color: _C.green, size: 20),
                    items: const [
                      DropdownMenuItem(value: 'en', child: Text('EN', style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: _C.ink))),
                      DropdownMenuItem(value: 'si', child: Text('සිං', style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: _C.ink))),
                      DropdownMenuItem(value: 'ta', child: Text('தம', style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: _C.ink))),
                    ],
                    onChanged: (val) {
                      if (val != null) MyApp.of(context).setLocale(val);
                    },
                  ),
                ),
              ),
              const SizedBox(width: 10),
              ValueListenableBuilder<int>(
                valueListenable: NotificationService.unreadCount,
                builder: (context, unreadCount, _) {
                  return GestureDetector(
                    onTap: () async {
                      await Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => const NotificationsScreen()),
                      );
                      _fetchUnreadNotifCount();
                    },
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: [
                        _roundedIconButton(Icons.notifications_none_rounded,
                            color: _C.green),
                        if (unreadCount > 0)
                          Positioned(
                            right: -3,
                            top: -3,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                              constraints: const BoxConstraints(minWidth: 20, minHeight: 20),
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: const Color(0xFFFF4D4F),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: Colors.white, width: 2),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(0xFFFF4D4F).withOpacity(0.5),
                                    blurRadius: 6,
                                    offset: const Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: Text(
                                unreadCount > 99 ? '99+' : '$unreadCount',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w800,
                                  height: 1,
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  );
                },
              ),
              const SizedBox(width: 12),
              GestureDetector(
                onTap: () async {
                  final result = await Navigator.push(
                    context,
                    MaterialPageRoute(builder: (context) => const ProfileScreen()),
                  );
                  if (result == true) {
                    setState(() => _isLoading = true);
                    _fetchUserData();
                  }
                },
                child: _roundedIconButton(Icons.person_outline_rounded,
                    color: _C.greenDark),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _roundedIconButton(IconData icon, {required Color color}) {
    return Container(
      width: 52,
      height: 52,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.08),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Icon(icon, color: color, size: 28),
    );
  }

  // ───────────────────────── Profile ─────────────────────────
  Widget _buildProfileSection() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(3),
            decoration: const BoxDecoration(
              shape: BoxShape.circle,
              gradient: LinearGradient(
                colors: [Color(0xFF34D399), Color(0xFF1FA2D8)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
            ),
            child: Container(
              padding: const EdgeInsets.all(2),
              decoration: const BoxDecoration(
                  color: Colors.white, shape: BoxShape.circle),
              child: CircleAvatar(
                radius: 38,
                backgroundColor: Colors.white,
                child: Text(
                  _firstName.isNotEmpty ? _firstName[0].toUpperCase() : 'C',
                  style: const TextStyle(
                    fontSize: 32,
                    fontWeight: FontWeight.bold,
                    color: _C.green,
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(MyApp.of(context).translate('welcome_back'),
                    style: TextStyle(
                        fontSize: 16,
                        color: _C.ink,
                        fontWeight: FontWeight.w600,
                        shadows: [
                          Shadow(
                              color: Colors.white,
                              blurRadius: 12,
                              offset: Offset(0, 1)),
                          Shadow(color: Colors.white, blurRadius: 4),
                        ])),
                Text(
                  _fullName.isNotEmpty ? _fullName : _firstName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 28,
                    height: 1.15,
                    fontWeight: FontWeight.w800,
                    color: _C.ink,
                    shadows: [
                      Shadow(
                          color: Colors.white,
                          blurRadius: 16,
                          offset: Offset(0, 1)),
                      Shadow(color: Colors.white, blurRadius: 6),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ───────────────────────── Points + report ─────────────────────────
  Widget _buildPointsAndReportCard() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: ValueListenableBuilder<int>(
        valueListenable: EcoPointsService.totalPoints,
        builder: (context, livePoints, _) {
          return GestureDetector(
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const ProfileScreen()),
              );
            },
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(26),
                boxShadow: [
                  BoxShadow(
                    color: _C.green.withOpacity(0.25),
                    blurRadius: 24,
                    offset: const Offset(0, 12),
                  ),
                ],
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(26),
                child: Column(
                  children: [
                    // Green hero
                    SizedBox(
                      height: 176,
                      child: Stack(
                        children: [
                          Positioned.fill(
                            child: CustomPaint(painter: _PointsWavePainter()),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(20, 18, 20, 0),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Container(
                                      width: 40,
                                      height: 40,
                                      decoration: BoxDecoration(
                                        color: Colors.white.withOpacity(0.18),
                                        borderRadius: BorderRadius.circular(12),
                                      ),
                                      child: const Icon(Icons.trending_up_rounded,
                                          color: Colors.white, size: 24),
                                    ),
                                    const SizedBox(width: 14),
                                    Text(MyApp.of(context).translate('your_points'),
                                        style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 19,
                                            fontWeight: FontWeight.w600)),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  _formatNumber(livePoints),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 56,
                                    fontWeight: FontWeight.w800,
                                    height: 1.05,
                                    letterSpacing: -1,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (livePoints > 0)
                            Positioned(
                              left: 20,
                              bottom: 14,
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 14, vertical: 8),
                                decoration: BoxDecoration(
                                  color: _C.greenSoft,
                                  borderRadius: BorderRadius.circular(20),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    const Icon(Icons.north_east_rounded,
                                        size: 16, color: _C.greenDark),
                                    const SizedBox(width: 6),
                                    Text('+$livePoints ${MyApp.of(context).translate('earned')}',
                                        style: const TextStyle(
                                            color: _C.greenDark,
                                            fontSize: 15,
                                            fontWeight: FontWeight.w700)),
                                  ],
                                ),
                              ),
                            ),
                          Positioned(
                            right: 22,
                            top: 26,
                            child: Transform.rotate(
                              angle: -0.2,
                              child: Text(
                                MyApp.of(context).translate('small_steps_impact'),
                                style: const TextStyle(
                            color: Colors.white,
                            fontSize: 17,
                            height: 1.15,
                            fontStyle: FontStyle.italic,
                            fontFamily: 'cursive',
                          ),
                        ),
                      ),
                    ),
                    Positioned(
                      right: 6,
                      top: 18,
                      child: Transform.rotate(
                        angle: 0.15,
                        child: const Icon(Icons.eco_rounded,
                            color: Color(0xFF9BE15D), size: 40),
                      ),
                    ),
                  ],
                ),
              ),
              // Active report strip
              if (_activeReports > 0 || _resolvedReports > 0)
                Container(
                  color: Colors.white,
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                  child: Row(
                  children: [
                    Container(
                      width: 52,
                      height: 52,
                      decoration: BoxDecoration(
                        color: _C.greenSoft,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Icon(Icons.description_outlined,
                          color: _C.green, size: 28),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Row(
                        children: [
                          Flexible(
                            child: Text(MyApp.of(context).translate('active_report'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w700,
                                    color: _C.ink)),
                          ),
                          const SizedBox(width: 8),
                          Text('$_activeReports',
                              style: const TextStyle(
                                  fontSize: 32,
                                  fontWeight: FontWeight.w700,
                                  color: _C.ink,
                                  height: 1)),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            _bar(_C.green),
                            const SizedBox(width: 4),
                            _bar(_C.green),
                            const SizedBox(width: 4),
                            _bar(Colors.grey.shade300),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.check_rounded,
                                size: 16, color: _C.green),
                            const SizedBox(width: 4),
                            Text('$_resolvedReports ${MyApp.of(context).translate('resolved')}',
                                style: const TextStyle(
                                    fontSize: 14,
                                    color: _C.greenDark,
                                    fontWeight: FontWeight.w600)),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(width: 6),
                    Icon(Icons.chevron_right_rounded,
                        color: Colors.grey.shade500),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  },
),
);
}

  Widget _bar(Color c) => Container(
        width: 26,
        height: 5,
        decoration:
            BoxDecoration(color: c, borderRadius: BorderRadius.circular(3)),
      );

  // ───────────────────────── Section title ─────────────────────────
  Widget _buildSectionTitle(IconData icon, String title, [String? action, VoidCallback? onActionTap]) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Expanded(
            child: Row(
              children: [
                Icon(icon, color: _C.green, size: 28),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: _C.ink,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (action != null && action.isNotEmpty) ...[
            const SizedBox(width: 10),
            GestureDetector(
              onTap: onActionTap,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    action,
                    style: const TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: _C.green,
                    ),
                  ),
                  const SizedBox(width: 4),
                  const Icon(
                    Icons.arrow_forward_rounded,
                    size: 18,
                    color: _C.green,
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Color _getNoticeAccent(String tag) {
    switch (tag.toLowerCase()) {
      case 'urgent': return const Color(0xFFEF4444);
      case 'alert': return const Color(0xFFF5B400);
      case 'event': return const Color(0xFF3B82F6);
      case 'maintenance': return const Color(0xFF8B5CF6);
      case 'notice':
      default: return _C.green;
    }
  }

  Color _getNoticeTint(String tag) {
    switch (tag.toLowerCase()) {
      case 'urgent': return const Color(0xFFFFF5F5);
      case 'alert': return const Color(0xFFFFFBEF);
      case 'event': return const Color(0xFFEFF6FF);
      case 'maintenance': return const Color(0xFFF5F3FF);
      case 'notice':
      default: return const Color(0xFFF0FDF4);
    }
  }

  IconData _getNoticeIcon(String tag) {
    switch (tag.toLowerCase()) {
      case 'urgent': return Icons.priority_high_rounded;
      case 'alert': return Icons.warning_amber_rounded;
      case 'event': return Icons.celebration_outlined;
      case 'maintenance': return Icons.build_circle_outlined;
      case 'notice':
      default: return Icons.campaign_rounded;
    }
  }

  // ───────────────────────── Notices ─────────────────────────
  Widget _buildNoticesList() {
    final w = MediaQuery.of(context).size.width;
    final cardW = w * 0.72;

    if (_liveNews.isEmpty) {
      return SizedBox(
        height: 168,
        child: ListView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          children: [
            _buildNoticeCard(
              width: cardW,
              accent: _C.green,
              tint: const Color(0xFFF0FDF4),
              icon: Icons.campaign_rounded,
              title: 'EcoMate Municipal News',
              tag: 'Notice',
              description:
                  'Municipal announcements and collection updates published by the council will display here live.',
              onTap: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(builder: (_) => const NewsFeedScreen(isStandalone: true)),
                );
              },
            ),
          ],
        ),
      );
    }

    return SizedBox(
      height: 168,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: _liveNews.length,
        separatorBuilder: (_, __) => const SizedBox(width: 14),
        itemBuilder: (context, i) {
          final item = _liveNews[i];
          return _buildNoticeCard(
            width: cardW,
            accent: _getNoticeAccent(item.tag),
            tint: _getNoticeTint(item.tag),
            icon: _getNoticeIcon(item.tag),
            title: item.title,
            tag: item.tag,
            description: item.description,
            onTap: () {
              Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const NewsFeedScreen(isStandalone: true)),
              );
            },
          );
        },
      ),
    );
  }

  Widget _buildNoticeCard({
    required double width,
    required Color accent,
    required Color tint,
    required IconData icon,
    required String title,
    required String tag,
    required String description,
    VoidCallback? onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: width,
        decoration: BoxDecoration(
          color: tint,
          borderRadius: BorderRadius.circular(22),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.05),
              blurRadius: 14,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(22),
          child: Stack(
            children: [
              Positioned(
                left: 0,
                top: 0,
                bottom: 0,
                child: Container(width: 5, color: accent),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 14, 14, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                            color: accent,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(icon, color: Colors.white, size: 22),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontSize: 19,
                                  fontWeight: FontWeight.w800,
                                  color: _C.ink)),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.7),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.campaign_outlined,
                                  size: 15, color: Colors.grey.shade600),
                              const SizedBox(width: 4),
                              Text(tag,
                                  style: TextStyle(
                                      fontSize: 12,
                                      color: Colors.grey.shade700,
                                      fontWeight: FontWeight.w600)),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Expanded(
                      child: Text(
                        description,
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            fontSize: 14.5, color: _C.muted, height: 1.4),
                      ),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: accent.withOpacity(0.12),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text('More Details',
                                style: TextStyle(
                                    fontSize: 13,
                                    color: accent,
                                    fontWeight: FontWeight.w700)),
                            const SizedBox(width: 4),
                            Icon(Icons.chevron_right_rounded,
                                size: 16, color: accent),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ───────────────────────── Services ─────────────────────────
  Widget _buildServicesGrid() {
    final t = MyApp.of(context).translate;
    final services = <_Service>[
      _Service(Icons.newspaper_rounded, t('news_feed'),
          const Color(0xFF12A05C), const Color(0xFFDDF5E8)),
      _Service(Icons.calendar_month_rounded, t('collection_schedule'),
          const Color(0xFF2563EB), const Color(0xFFDDE8FF)),
      _Service(Icons.location_on_outlined, t('live_routes'),
          const Color(0xFF7C3AED), const Color(0xFFE9DDFF)),
      _Service(Icons.bolt_rounded, t('quick_actions'), const Color(0xFFF97316),
          const Color(0xFFFFE6D1)),
      _Service(Icons.description_outlined, t('request_report'),
          const Color(0xFF0D9488), const Color(0xFFD2F5EF)),
      _Service(Icons.history_rounded, t('history_requests'),
          const Color(0xFFDB2777), const Color(0xFFFFDCEB)),
    ];

    final w = (MediaQuery.of(context).size.width - 40 - 24) / 3;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Wrap(
        spacing: 12,
        runSpacing: 12,
        children: services.map((s) {
          return Container(
            width: w,
            height: 118,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withOpacity(0.15),
                  blurRadius: 12,
                  spreadRadius: 1,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(20),
              child: InkWell(
                borderRadius: BorderRadius.circular(20),
                onTap: () {
                  if (s.icon == Icons.location_on_outlined) {
                    setState(() => _navIndex = 2);
                  } else if (s.icon == Icons.calendar_month_rounded) {
                    setState(() => _navIndex = 1);
                  } else if (s.icon == Icons.newspaper_rounded) {
                    Navigator.push(
                      context,
                      MaterialPageRoute(
                          builder: (_) => const NewsFeedScreen(isStandalone: true)),
                    );
                  } else if (s.icon == Icons.description_outlined || s.icon == Icons.bolt_rounded) {
                    setState(() => _navIndex = 3);
                  } else if (s.icon == Icons.history_rounded) {
                    setState(() => _navIndex = 4);
                  }
                },
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 12, 8, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Container(
                        width: 46,
                        height: 46,
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [s.tint, s.tint.withOpacity(0.55)],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Icon(s.icon, color: s.color, size: 26),
                      ),
                      const Spacer(),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Expanded(
                            child: Text(
                              s.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w700,
                                  color: _C.ink,
                                  height: 1.2),
                            ),
                          ),
                          Icon(Icons.chevron_right_rounded,
                              size: 18, color: Colors.grey.shade500),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  // ───────────────────────── Bottom bar ─────────────────────────
  Widget _buildBottomBar() {
    final t = MyApp.of(context).translate;
    final bottomInset = MediaQuery.of(context).padding.bottom;
    final w = MediaQuery.of(context).size.width;
    return SizedBox(
      height: 104 + bottomInset,
      child: Stack(
        alignment: Alignment.bottomCenter,
        children: [
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: CustomPaint(
              painter: _NavBarPainter(),
              child: Container(
                height: 64 + bottomInset,
                padding: EdgeInsets.only(bottom: bottomInset),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                        child: _navItem(Icons.home_rounded, t('home'), 0)),
                    Expanded(
                        child: _navItem(
                            Icons.calendar_today_outlined, t('schedule'), 1)),
                    Expanded(
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => setState(() => _navIndex = 2),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const SizedBox(height: 34), // placeholder for icon space
                            const SizedBox(height: 2),
                            Text(t('routes'),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                    color: _C.green,
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700)),
                          ],
                        ),
                      ),
                    ),
                    Expanded(
                        child: _navItem(Icons.description_outlined, t('report'), 3)),
                    Expanded(
                        child: _navItem(Icons.history_rounded, t('history'), 4)),
                  ],
                ),
              ),
            ),
          ),
          // Map FAB -> Now in the center at index 2
          Positioned(
            bottom: 34 + bottomInset,
            child: GestureDetector(
              onTap: () => setState(() => _navIndex = 2),
              child: Container(
                width: 60,
                height: 60,
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: _C.green.withOpacity(0.3),
                      blurRadius: 16,
                      offset: const Offset(0, 6),
                    ),
                  ],
                ),
                child: Container(
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: [Color(0xFF22B573), Color(0xFF0B8A4C)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                  ),
                  child: const Icon(Icons.add_location_rounded,
                      size: 30, color: Colors.white),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _navItem(IconData icon, String label, int index) {
    final active = _navIndex == index;
    final color = active ? _C.green : Colors.grey.shade500;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: () => setState(() => _navIndex = index),
      child: Stack(
        alignment: Alignment.center,
        children: [
          Positioned(
            top: 0,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 28,
              height: 3,
              decoration: BoxDecoration(
                color: active ? _C.green : Colors.transparent,
                borderRadius: const BorderRadius.vertical(bottom: Radius.circular(3)),
              ),
            ),
          ),
          Column(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 4),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                decoration: BoxDecoration(
                  color: active ? _C.greenSoft : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(icon, color: color, size: 22),
              ),
              const SizedBox(height: 2),
              Text(label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                      color: color,
                      fontSize: 11,
                      fontWeight: active ? FontWeight.w700 : FontWeight.w500)),
            ],
          ),
        ],
      ),
    );
  }
}

class _Service {
  final IconData icon;
  final String title;
  final Color color;
  final Color tint;
  _Service(this.icon, this.title, this.color, this.tint);
}

// ───────────────────────── Header background ─────────────────────────
/// Uses `assets/header_bg.png` if you add one (sky + stupa + mountains),
/// otherwise falls back to a painted illustration.
class _HeaderBackground extends StatelessWidget {
  const _HeaderBackground();

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [Color(0xFFD6EEF8), Color(0xFFEAF6F6), _C.bg],
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
            ),
          ),
        ),
        Image.asset(
          'assets/header_bg.png',
          fit: BoxFit.cover,
          alignment: Alignment.topRight,
          errorBuilder: (_, __, ___) =>
              CustomPaint(painter: _LandscapePainter()),
        ),
      ],
    );
  }
}

class _LandscapePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;

    // Far mountains
    final far = Path()
      ..moveTo(w * 0.45, 215)
      ..quadraticBezierTo(w * 0.62, 120, w * 0.78, 165)
      ..quadraticBezierTo(w * 0.9, 130, w, 150)
      ..lineTo(w, 250)
      ..lineTo(w * 0.45, 250)
      ..close();
    canvas.drawPath(far, Paint()..color = const Color(0xFFB9D9E6));

    // Near hill
    final hill = Path()
      ..moveTo(w * 0.55, 250)
      ..quadraticBezierTo(w * 0.72, 150, w * 0.88, 190)
      ..quadraticBezierTo(w * 0.97, 200, w, 185)
      ..lineTo(w, 260)
      ..lineTo(w * 0.55, 260)
      ..close();
    canvas.drawPath(
      hill,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFF6DBE6B), Color(0xFF2E8B57)],
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
        ).createShader(Rect.fromLTWH(w * 0.55, 150, w * 0.45, 110)),
    );

    // Stupa
    final cx = w * 0.84;
    const base = 192.0;
    final white = Paint()..color = Colors.white;
    canvas.drawRRect(
        RRect.fromRectAndRadius(
            Rect.fromCenter(center: Offset(cx, base - 4), width: 58, height: 8),
            const Radius.circular(3)),
        white);
    canvas.drawArc(
        Rect.fromCenter(center: Offset(cx, base - 8), width: 46, height: 52),
        math.pi,
        math.pi,
        true,
        white);
    canvas.drawRect(
        Rect.fromCenter(center: Offset(cx, base - 40), width: 12, height: 8),
        Paint()..color = const Color(0xFFE5E7EB));
    final spire = Path()
      ..moveTo(cx - 5, base - 44)
      ..lineTo(cx, base - 84)
      ..lineTo(cx + 5, base - 44)
      ..close();
    canvas.drawPath(spire, white);
    canvas.drawLine(Offset(cx, base - 84), Offset(cx, base - 98),
        Paint()..color = const Color(0xFF9CA3AF)..strokeWidth = 1.5);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

// ───────────────────────── Points card waves ─────────────────────────
class _PointsWavePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0xFF0B6B4A), Color(0xFF138A55), Color(0xFF1E9E6A)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ).createShader(rect),
    );

    // Light wave
    final w1 = Path()
      ..moveTo(size.width * 0.25, size.height)
      ..cubicTo(size.width * 0.45, size.height * 0.35, size.width * 0.7,
          size.height * 0.95, size.width, size.height * 0.3)
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(w1, Paint()..color = Colors.white.withOpacity(0.07));

    // Blue wave
    final w2 = Path()
      ..moveTo(size.width * 0.4, size.height)
      ..cubicTo(size.width * 0.6, size.height * 0.4, size.width * 0.8,
          size.height * 1.1, size.width, size.height * 0.6)
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(w2, Paint()..color = Colors.white.withOpacity(0.12));
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

// ------------------------- Bottom nav shape -------------------------
class _NavBarPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const r = 24.0; // top corner radius
    const notchR = 38.0; // notch radius around FAB
    final cx = size.width / 2; // center item

    final path = Path()
      ..moveTo(0, r)
      ..quadraticBezierTo(0, 0, r, 0)
      ..lineTo(cx - notchR - 12, 0)
      ..cubicTo(cx - notchR + 2, 0, cx - notchR + 4, 12, cx - notchR + 12, 18)
      ..arcToPoint(Offset(cx + notchR - 12, 18),
          radius: const Radius.circular(notchR - 6), clockwise: false)
      ..cubicTo(cx + notchR - 4, 12, cx + notchR - 2, 0, cx + notchR + 12, 0)
      ..lineTo(size.width - r, 0)
      ..quadraticBezierTo(size.width, 0, size.width, r)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();

    canvas.drawShadow(path, Colors.black.withOpacity(0.25), 12, false);
    canvas.drawPath(path, Paint()..color = Colors.white);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
