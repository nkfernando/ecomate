import 'package:flutter/material.dart';
import 'main.dart';
import 'notification_service.dart';
import 'routes_map_screen.dart';
import 'schedule_calendar_screen.dart';
import 'news_feed_screen.dart';
import 'history_screen.dart';

// Brand colors
class _C {
  static const green = Color(0xFF10B981);
  static const greenDark = Color(0xFF0D7C4D);
  static const greenLight = Color(0xFFD1FAE5);
  static const bg = Color(0xFFF6FBF7);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
}

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  String _activeFilter = 'All'; // 'All' | 'Unread'

  @override
  void initState() {
    super.initState();
    NotificationService.init();
  }

  void _handleNotificationTap(AppNotification item) {
    NotificationService.markAsRead(item.id);

    // Deep link navigation based on notification type
    if (item.type == 'schedule') {
      DateTime? targetDate;
      final match = RegExp(r'\b\d{4}-\d{2}-\d{2}\b').firstMatch(item.message);
      if (match != null) {
        targetDate = DateTime.tryParse(match.group(0)!);
      }
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (_) => ScheduleCalendarScreen(isStandalone: true, initialDate: targetDate),
        ),
      );
    } else if (item.type == 'news') {
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const NewsFeedScreen(isStandalone: true)),
      );
    } else if (item.type == 'truck') {
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const RoutesMapScreen(isStandalone: true)),
      );
    } else if (item.type == 'request' || item.type == 'report') {
      Navigator.push(
        context,
        MaterialPageRoute(builder: (_) => const HistoryScreen(isStandalone: true)),
      );
    }
  }

  Color _getTypeColor(String type) {
    switch (type.toLowerCase()) {
      case 'schedule':
        return const Color(0xFF10B981);
      case 'news':
        return const Color(0xFF3B82F6);
      case 'truck':
      case 'request':
        return const Color(0xFF7C3AED);
      case 'report':
      case 'alert':
        return const Color(0xFFEF4444);
      case 'system':
      default:
        return const Color(0xFF0D9488);
    }
  }

  IconData _getTypeIcon(String type) {
    switch (type.toLowerCase()) {
      case 'schedule':
        return Icons.calendar_month_rounded;
      case 'news':
        return Icons.campaign_rounded;
      case 'truck':
      case 'request':
        return Icons.local_shipping_outlined;
      case 'report':
        return Icons.report_problem_rounded;
      case 'alert':
        return Icons.warning_amber_rounded;
      case 'system':
      default:
        return Icons.verified_user_outlined;
    }
  }

  String _formatRelativeTime(DateTime dt) {
    final diff = DateTime.now().difference(dt);
    if (diff.inMinutes < 1) return 'Just now';
    if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
    if (diff.inHours < 24) return '${diff.inHours}h ago';
    if (diff.inDays < 7) return '${diff.inDays}d ago';
    return '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;

    return ValueListenableBuilder<List<AppNotification>>(
      valueListenable: NotificationService.notifications,
      builder: (context, notifsList, _) {
        final unreadCount = notifsList.where((n) => !n.isRead).length;

        final displayedNotifications = notifsList.where((n) {
          if (_activeFilter == 'Unread') return !n.isRead;
          return true;
        }).toList();

        return Scaffold(
          backgroundColor: _C.bg,
          body: Stack(
            children: [
              // Curved green gradient header
              Positioned(
                top: 0,
                left: 0,
                right: 0,
                height: 190,
                child: Container(
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(
                      colors: [_C.green, _C.greenDark],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    borderRadius: BorderRadius.only(
                      bottomLeft: Radius.circular(32),
                      bottomRight: Radius.circular(32),
                    ),
                  ),
                ),
              ),

              SafeArea(
                bottom: false,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildHeader(context, t, unreadCount),
                    const SizedBox(height: 12),
                    _buildFilterTabs(t, notifsList.length, unreadCount),
                    const SizedBox(height: 10),

                    // Notifications List
                    Expanded(
                      child: displayedNotifications.isEmpty
                          ? _buildEmptyState(t)
                          : ListView.separated(
                              physics: const BouncingScrollPhysics(),
                              padding: const EdgeInsets.fromLTRB(20, 8, 20, 90),
                              itemCount: displayedNotifications.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 12),
                              itemBuilder: (context, idx) {
                                return _buildNotificationCard(displayedNotifications[idx], t);
                              },
                            ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildHeader(BuildContext context, String Function(String) t, int unreadCount) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      child: Row(
        children: [
          GestureDetector(
            onTap: () => Navigator.pop(context, unreadCount),
            child: Container(
              padding: const EdgeInsets.all(8),
              margin: const EdgeInsets.only(right: 12),
              decoration: BoxDecoration(
                color: Colors.white.withOpacity(0.2),
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(Icons.arrow_back_ios_new_rounded, color: Colors.white, size: 20),
            ),
          ),
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.2),
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(Icons.notifications_active_rounded, color: Colors.white, size: 26),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('notifications'),
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  unreadCount > 0 ? '$unreadCount unread updates' : 'All caught up!',
                  style: TextStyle(
                    color: Colors.white.withOpacity(0.9),
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          // Mark all read button
          if (unreadCount > 0)
            GestureDetector(
              onTap: () => NotificationService.markAllAsRead(),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white.withOpacity(0.25),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.done_all_rounded, color: Colors.white, size: 16),
                    const SizedBox(width: 4),
                    Text(
                      t('mark_all_read'),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildFilterTabs(String Function(String) t, int totalCount, int unreadCount) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        children: [
          _buildFilterChip(t('all'), 'All', totalCount),
          const SizedBox(width: 10),
          _buildFilterChip(t('unread'), 'Unread', unreadCount),
        ],
      ),
    );
  }

  Widget _buildFilterChip(String label, String value, int count) {
    final isSelected = _activeFilter == value;
    return GestureDetector(
      onTap: () => setState(() => _activeFilter = value),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? _C.greenDark : Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(isSelected ? 0.15 : 0.04),
              blurRadius: 8,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: isSelected ? Colors.white : _C.ink,
              ),
            ),
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: isSelected ? Colors.white.withOpacity(0.25) : _C.greenLight,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                '$count',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: isSelected ? Colors.white : _C.greenDark,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNotificationCard(AppNotification item, String Function(String) t) {
    final color = _getTypeColor(item.type);
    final icon = _getTypeIcon(item.type);

    return GestureDetector(
      onTap: () => _handleNotificationTap(item),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: item.isRead ? Colors.white : const Color(0xFFF0FDF4),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: item.isRead ? const Color(0xFFE5E7EB) : _C.green.withOpacity(0.3),
            width: item.isRead ? 1 : 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(item.isRead ? 0.03 : 0.06),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Icon
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: color.withOpacity(0.12),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(icon, color: color, size: 24),
            ),
            const SizedBox(width: 14),

            // Content
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          item.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 15.5,
                            fontWeight: item.isRead ? FontWeight.w700 : FontWeight.w800,
                            color: _C.ink,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        _formatRelativeTime(item.createdAt),
                        style: const TextStyle(
                          fontSize: 11.5,
                          color: _C.muted,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 5),

                  Text(
                    item.message,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13.5,
                      color: item.isRead ? _C.muted : const Color(0xFF374151),
                      height: 1.4,
                      fontWeight: item.isRead ? FontWeight.w400 : FontWeight.w500,
                    ),
                  ),
                  const SizedBox(height: 10),

                  // Actions row: Mark as read button / Read indicator
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          if (!item.isRead) ...[
                            Container(
                              width: 8,
                              height: 8,
                              decoration: const BoxDecoration(
                                color: Color(0xFF10B981),
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 6),
                            const Text(
                              'Unread',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: _C.greenDark,
                              ),
                            ),
                          ] else
                            Text(
                              t('read'),
                              style: const TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: _C.muted,
                              ),
                            ),
                        ],
                      ),

                      if (!item.isRead)
                        GestureDetector(
                          onTap: () => NotificationService.markAsRead(item.id),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: _C.greenLight,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.check_rounded, size: 14, color: _C.greenDark),
                                const SizedBox(width: 4),
                                Text(
                                  t('mark_as_read'),
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: _C.greenDark,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState(String Function(String) t) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.notifications_off_outlined, size: 54, color: Color(0xFF94A3B8)),
            const SizedBox(height: 14),
            Text(
              t('no_notifications'),
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: _C.muted,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'You are up to date on all collection schedules, route updates, and council notices.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: _C.muted),
            ),
          ],
        ),
      ),
    );
  }
}
