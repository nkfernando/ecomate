import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'main.dart';
import 'request_report_screen.dart';

class _C {
  static const green = Color(0xFF10B981);
  static const greenDark = Color(0xFF0D7C4D);
  static const greenSoft = Color(0xFFD1FAE5);
  static const bg = Color(0xFFF6FBF7);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
}

class HistoryItem {
  final String id;
  final String type; // 'request' or 'report'
  final String title;
  final String? subtitle; // issue_type or waste_type
  final String description;
  final String address;
  final String? date;
  final String status;
  final String? adminMessage;
  final String? imageUrl;
  final DateTime createdAt;

  HistoryItem({
    required this.id,
    required this.type,
    required this.title,
    this.subtitle,
    required this.description,
    required this.address,
    this.date,
    required this.status,
    this.adminMessage,
    this.imageUrl,
    required this.createdAt,
  });
}

class HistoryScreen extends StatefulWidget {
  final bool isStandalone;
  const HistoryScreen({super.key, this.isStandalone = false});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  List<HistoryItem> _items = [];
  bool _isLoading = true;
  String _activeFilter = 'All'; // 'All' | 'Requests' | 'Reports'
  Timer? _poller;
  RealtimeChannel? _requestsSub;
  RealtimeChannel? _reportsSub;

  @override
  void initState() {
    super.initState();
    _fetchHistory();
    _setupRealtime();

    _poller = Timer.periodic(const Duration(seconds: 4), (_) {
      if (mounted) _fetchHistory(silent: true);
    });
  }

  @override
  void dispose() {
    _poller?.cancel();
    if (_requestsSub != null) Supabase.instance.client.removeChannel(_requestsSub!);
    if (_reportsSub != null) Supabase.instance.client.removeChannel(_reportsSub!);
    super.dispose();
  }

  void _setupRealtime() {
    try {
      _requestsSub = Supabase.instance.client
          .channel('public:history-requests')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'requests',
            callback: (_) => _fetchHistory(silent: true),
          )
          .subscribe();

      _reportsSub = Supabase.instance.client
          .channel('public:history-reports')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'reports',
            callback: (_) => _fetchHistory(silent: true),
          )
          .subscribe();
    } catch (_) {}
  }

  Future<void> _fetchHistory({bool silent = false}) async {
    try {
      final List<HistoryItem> list = [];

      // 1. Fetch Truck Requests
      final reqRes = await Supabase.instance.client
          .from('requests')
          .select('*')
          .order('created_at', ascending: false);

      for (var row in (reqRes as List)) {
        list.add(HistoryItem(
          id: row['id']?.toString() ?? '',
          type: 'request',
          title: row['title']?.toString() ?? 'Truck Request',
          subtitle: row['waste_type']?.toString() ?? 'General Waste',
          description: row['description']?.toString() ?? '',
          address: row['address']?.toString() ?? '',
          date: row['request_date']?.toString(),
          status: row['status']?.toString() ?? 'Pending',
          adminMessage: row['admin_message']?.toString(),
          imageUrl: null,
          createdAt: row['created_at'] != null 
              ? DateTime.tryParse(row['created_at'].toString()) ?? DateTime.now()
              : DateTime.now(),
        ));
      }

      // 2. Fetch Waste Reports
      final repRes = await Supabase.instance.client
          .from('reports')
          .select('*')
          .order('created_at', ascending: false);

      for (var row in (repRes as List)) {
        list.add(HistoryItem(
          id: row['id']?.toString() ?? '',
          type: 'report',
          title: row['title']?.toString() ?? 'Waste Problem Report',
          subtitle: row['issue_type']?.toString() ?? 'Waste Issue',
          description: row['description']?.toString() ?? '',
          address: row['location_address']?.toString() ?? '',
          date: null,
          status: row['status']?.toString() ?? 'Pending',
          adminMessage: row['admin_message']?.toString(),
          imageUrl: row['image_url']?.toString(),
          createdAt: row['created_at'] != null 
              ? DateTime.tryParse(row['created_at'].toString()) ?? DateTime.now()
              : DateTime.now(),
        ));
      }

      // Sort by creation time descending
      list.sort((a, b) => b.createdAt.compareTo(a.createdAt));

      if (mounted) {
        setState(() {
          _items = list;
          _isLoading = false;
        });
      }
    } catch (e) {
      debugPrint('History fetch error: $e');
      if (mounted && !silent) setState(() => _isLoading = false);
    }
  }

  List<HistoryItem> get _filteredItems {
    if (_activeFilter == 'Requests') {
      return _items.where((i) => i.type == 'request').toList();
    }
    if (_activeFilter == 'Reports') {
      return _items.where((i) => i.type == 'report').toList();
    }
    return _items;
  }

  Color _getStatusBg(String status) {
    switch (status.toLowerCase()) {
      case 'approved':
      case 'resolved':
        return const Color(0xFFD1FAE5);
      case 'rejected':
      case 'dismissed':
        return const Color(0xFFFEE2E2);
      case 'in progress':
        return const Color(0xFFDBEAFE);
      case 'pending':
      default:
        return const Color(0xFFFEF3C7);
    }
  }

  Color _getStatusTextColor(String status) {
    switch (status.toLowerCase()) {
      case 'approved':
      case 'resolved':
        return const Color(0xFF065F46);
      case 'rejected':
      case 'dismissed':
        return const Color(0xFF991B1B);
      case 'in progress':
        return const Color(0xFF1E40AF);
      case 'pending':
      default:
        return const Color(0xFF92400E);
    }
  }

  String _getLocalizedStatus(String status, String Function(String) t) {
    switch (status.toLowerCase()) {
      case 'pending':
        return t('pending_status');
      case 'approved':
        return t('approved_status');
      case 'rejected':
      case 'dismissed':
        return t('rejected_status');
      case 'in progress':
        return t('in_progress_status');
      case 'resolved':
        return t('resolved_status');
      default:
        return status;
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    final displayed = _filteredItems;

    return Scaffold(
      backgroundColor: _C.bg,
      body: Stack(
        children: [
          // Curved Green Gradient Header
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 220,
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
              children: [
                _buildHeader(t),
                const SizedBox(height: 12),
                _buildFilterChips(t),
                const SizedBox(height: 12),

                // History List
                Expanded(
                  child: RefreshIndicator(
                    color: _C.green,
                    onRefresh: () => _fetchHistory(),
                    child: _isLoading
                        ? const Center(child: CircularProgressIndicator(color: _C.green))
                        : displayed.isEmpty
                            ? _buildEmptyState(t)
                            : ListView.separated(
                                physics: const AlwaysScrollableScrollPhysics(
                                  parent: BouncingScrollPhysics(),
                                ),
                                padding: const EdgeInsets.fromLTRB(20, 6, 20, 100),
                                itemCount: displayed.length,
                                separatorBuilder: (_, __) => const SizedBox(height: 14),
                                itemBuilder: (context, idx) {
                                  return _buildHistoryCard(displayed[idx], t);
                                },
                              ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHeader(String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      child: Row(
        children: [
          if (widget.isStandalone)
            GestureDetector(
              onTap: () => Navigator.pop(context),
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
            child: const Icon(Icons.history_rounded, color: Colors.white, size: 26),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('history_title'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  t('history_subtitle'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Colors.white.withOpacity(0.9),
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.25),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Text(
              '${_items.length} ${t('all')}',
              style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChips(String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        children: [
          _chip(t('all_filter'), 'All', _items.length),
          const SizedBox(width: 8),
          _chip(t('requests_filter'), 'Requests', _items.where((i) => i.type == 'request').length),
          const SizedBox(width: 8),
          _chip(t('reports_filter'), 'Reports', _items.where((i) => i.type == 'report').length),
        ],
      ),
    );
  }

  Widget _chip(String displayLabel, String filterKey, int count) {
    final isSelected = _activeFilter == filterKey;
    return GestureDetector(
      onTap: () => setState(() => _activeFilter = filterKey),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? _C.green : Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.06),
              blurRadius: 8,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              displayLabel,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w800,
                color: isSelected ? Colors.white : _C.ink,
              ),
            ),
            const SizedBox(width: 6),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: isSelected ? Colors.white.withOpacity(0.25) : _C.greenSoft,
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

  Widget _buildHistoryCard(HistoryItem item, String Function(String) t) {
    final statusBg = _getStatusBg(item.status);
    final statusColor = _getStatusTextColor(item.status);
    final isRequest = item.type == 'request';

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.06),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Top Row: Type Tag & Status Badge
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: isRequest ? const Color(0xFFD1FAE5) : const Color(0xFFFEF3C7),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            isRequest ? Icons.local_shipping_outlined : Icons.report_problem_outlined,
                            size: 14,
                            color: isRequest ? _C.greenDark : const Color(0xFFB45309),
                          ),
                          const SizedBox(width: 4),
                          Text(
                            isRequest ? t('request_truck_tab') : t('report_problem_tab'),
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              color: isRequest ? _C.greenDark : const Color(0xFFB45309),
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (item.subtitle != null) ...[
                      const SizedBox(width: 8),
                      Text(
                        '• ${t(item.subtitle!)}',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: _C.muted),
                      ),
                    ],
                  ],
                ),

                // Status Badge
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: statusBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    _getLocalizedStatus(item.status, t),
                    style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: statusColor),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),

            // Title
            Text(
              item.title,
              style: const TextStyle(fontSize: 16.5, fontWeight: FontWeight.w800, color: _C.ink),
            ),
            const SizedBox(height: 4),

            // Target Date or Address Row
            Row(
              children: [
                if (item.date != null) ...[
                  const Icon(Icons.event_rounded, size: 14, color: _C.green),
                  const SizedBox(width: 4),
                  Text(
                    item.date!,
                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700, color: _C.greenDark),
                  ),
                  const SizedBox(width: 8),
                  const Text('•', style: TextStyle(color: _C.muted)),
                  const SizedBox(width: 8),
                ],
                const Icon(Icons.location_on_outlined, size: 14, color: _C.muted),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    item.address,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12.5, color: _C.muted, fontWeight: FontWeight.w500),
                  ),
                ),
              ],
            ),

            // Image Preview (if attached)
            if (item.imageUrl != null) ...[
              const SizedBox(height: 10),
              ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Image.network(
                  item.imageUrl!,
                  height: 120,
                  width: double.infinity,
                  fit: BoxFit.cover,
                  errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                ),
              ),
            ],

            // Description
            if (item.description.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                item.description,
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 13, color: Color(0xFF374151), height: 1.35),
              ),
            ],

            // Council Response Feedback Capsule
            if (item.adminMessage != null && item.adminMessage!.isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: item.status.toLowerCase() == 'approved' || item.status.toLowerCase() == 'resolved'
                      ? const Color(0xFFECFDF5)
                      : const Color(0xFFFEF2F2),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: item.status.toLowerCase() == 'approved' || item.status.toLowerCase() == 'resolved'
                        ? const Color(0xFFA7F3D0)
                        : const Color(0xFFFECACA),
                  ),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      item.status.toLowerCase() == 'approved' || item.status.toLowerCase() == 'resolved'
                          ? Icons.verified_rounded
                          : Icons.info_outline_rounded,
                      size: 20,
                      color: item.status.toLowerCase() == 'approved' || item.status.toLowerCase() == 'resolved'
                          ? const Color(0xFF047857)
                          : const Color(0xFFB91C1C),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${t('council_feedback')} (${_getLocalizedStatus(item.status, t)})',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: item.status.toLowerCase() == 'approved' || item.status.toLowerCase() == 'resolved'
                                  ? const Color(0xFF047857)
                                  : const Color(0xFFB91C1C),
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            item.adminMessage!,
                            style: const TextStyle(fontSize: 12.5, color: Color(0xFF1E293B), height: 1.35),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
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
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 16),
                ],
              ),
              child: const Icon(Icons.inbox_outlined, size: 40, color: Color(0xFF94A3B8)),
            ),
            const SizedBox(height: 16),
            Text(
              t('no_submissions'),
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: _C.ink),
            ),
            const SizedBox(height: 6),
            Text(
              t('no_submissions_sub'),
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13, color: _C.muted, height: 1.4),
            ),
          ],
        ),
      ),
    );
  }
}
