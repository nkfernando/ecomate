import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'login_screen.dart';
import 'routes_map_screen.dart';
import 'live_gps_service.dart';
import 'main.dart';

class _C {
  static const green = Color(0xFF10B981);
  static const greenDark = Color(0xFF0D7C4D);
  static const greenSoft = Color(0xFFD1FAE5);
  static const bg = Color(0xFFF6FBF7);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
}

class CollectorTaskItem {
  final String id;
  final String division;
  final String date;
  final String timeSlot;
  final String wasteType;
  final String truck;
  final String collector;
  String status; // 'Scheduled', 'In Progress', 'Completed'

  CollectorTaskItem({
    required this.id,
    required this.division,
    required this.date,
    required this.timeSlot,
    required this.wasteType,
    required this.truck,
    required this.collector,
    required this.status,
  });

  factory CollectorTaskItem.fromJson(Map<String, dynamic> json) {
    String cleanDate = json['date']?.toString() ?? json['schedule_date']?.toString() ?? '';
    if (cleanDate.contains('T')) cleanDate = cleanDate.split('T')[0];

    return CollectorTaskItem(
      id: json['id']?.toString() ?? '',
      division: json['division']?.toString() ?? 'Gampaha Route',
      date: cleanDate.isNotEmpty ? cleanDate : DateTime.now().toIso8601String().split('T')[0],
      timeSlot: json['time_slot']?.toString() ?? '07:30 AM - 10:30 AM',
      wasteType: json['waste_type']?.toString() ?? 'Organic Waste',
      truck: json['truck']?.toString() ?? json['truck_id']?.toString() ?? 'TRK-001',
      collector: json['collector']?.toString() ?? 'Kamal Perera',
      status: json['status']?.toString() ?? 'Scheduled',
    );
  }
}

class CollectorPortal extends StatefulWidget {
  final String? collectorEmail;
  final String? collectorName;
  final String? truckId;

  const CollectorPortal({
    super.key,
    this.collectorEmail,
    this.collectorName,
    this.truckId,
  });

  @override
  State<CollectorPortal> createState() => _CollectorPortalState();
}

class _CollectorPortalState extends State<CollectorPortal> {
  bool isShiftActive = false;
  late String _selectedTruck;
  bool isGpsSharing = false;

  String _collectorName = 'Kamal Perera';
  String _collectorBadge = 'COL-001';
  String _collectorEmail = 'kamal@ecomate.com';

  List<CollectorTaskItem> _tasks = [];
  bool _isLoadingTasks = true;
  Timer? _poller;
  RealtimeChannel? _schedulesChannel;

  @override
  void initState() {
    super.initState();
    _selectedTruck = widget.truckId ?? 'TRK-001';
    if (widget.collectorName != null && widget.collectorName!.isNotEmpty) {
      _collectorName = widget.collectorName!;
    }
    if (widget.collectorEmail != null && widget.collectorEmail!.isNotEmpty) {
      _collectorEmail = widget.collectorEmail!;
    }

    _loadCollectorProfile();
    _fetchAssignedTasks();
    _setupRealtime();

    _poller = Timer.periodic(const Duration(seconds: 4), (_) {
      if (mounted) _fetchAssignedTasks(silent: true);
    });
  }

  @override
  void dispose() {
    _poller?.cancel();
    if (_schedulesChannel != null) {
      Supabase.instance.client.removeChannel(_schedulesChannel!);
    }
    super.dispose();
  }

  void _setupRealtime() {
    try {
      _schedulesChannel = Supabase.instance.client
          .channel('public:collector-schedules')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'schedules',
            callback: (_) => _fetchAssignedTasks(silent: true),
          )
          .subscribe();
    } catch (_) {}
  }

  Future<void> _loadCollectorProfile() async {
    try {
      final user = Supabase.instance.client.auth.currentUser;
      final email = widget.collectorEmail ?? user?.email ?? _collectorEmail;

      final res = await Supabase.instance.client
          .from('users')
          .select('*')
          .eq('email', email)
          .maybeSingle();

      if (res != null) {
        if (mounted) {
          setState(() {
            _collectorName = res['name'] ?? _collectorName;
            _collectorBadge = res['collector_id'] ?? _collectorBadge;
            if (res['truck_id'] != null && res['truck_id'].toString().isNotEmpty) {
              _selectedTruck = res['truck_id'];
            }
          });
        }
      }
    } catch (_) {}
  }

  Future<void> _fetchAssignedTasks({bool silent = false}) async {
    try {
      final data = await Supabase.instance.client
          .from('schedules')
          .select('*');

      if (data != null && data is List) {
        final List<CollectorTaskItem> parsed = [];
        for (var row in data) {
          final item = CollectorTaskItem.fromJson(row);
          // Match by collector name, truck ID, or collector ID
          final matchCollector = item.collector.toLowerCase().contains(_collectorName.toLowerCase()) ||
              _collectorName.toLowerCase().contains(item.collector.toLowerCase());
          final matchTruck = item.truck == _selectedTruck;

          if (matchCollector || matchTruck) {
            parsed.add(item);
          }
        }

        // Sort: In Progress first, then Scheduled, then Completed
        parsed.sort((a, b) {
          int priority(String s) {
            if (s.toLowerCase() == 'in progress') return 0;
            if (s.toLowerCase() == 'scheduled') return 1;
            return 2;
          }
          final pDiff = priority(a.status).compareTo(priority(b.status));
          if (pDiff != 0) return pDiff;
          return a.date.compareTo(b.date);
        });

        if (mounted) {
          setState(() {
            _tasks = parsed;
            _isLoadingTasks = false;
          });
        }
      }
    } catch (e) {
      if (mounted && !silent) setState(() => _isLoadingTasks = false);
    }
  }

  void _onShiftChanged(bool val) {
    setState(() {
      isShiftActive = val;
      isGpsSharing = val;
    });
    LiveGpsService.setGpsActive(_selectedTruck, val);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          val ? 'Shift Started! GPS is broadcasting live location.' : 'Shift Ended. GPS broadcasting disabled.',
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        backgroundColor: val ? const Color(0xFF0D7C4D) : const Color(0xFF334155),
        duration: const Duration(seconds: 2),
      ),
    );
  }

  void _onGpsToggle(bool val) {
    setState(() {
      isGpsSharing = val;
    });
    LiveGpsService.setGpsActive(_selectedTruck, val);
  }

  Future<void> _updateTaskStatus(CollectorTaskItem task, String newStatus) async {
    setState(() {
      task.status = newStatus;
    });

    try {
      await Supabase.instance.client
          .from('schedules')
          .update({'status': newStatus})
          .eq('id', task.id);

      if (newStatus == 'In Progress' && !isGpsSharing) {
        setState(() {
          isShiftActive = true;
          isGpsSharing = true;
        });
        LiveGpsService.setGpsActive(_selectedTruck, true);
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              newStatus == 'Completed'
                  ? 'Collection route for ${task.division} marked as Completed! Great job.'
                  : 'Route started! Drive safely and follow live GPS path.',
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
            backgroundColor: newStatus == 'Completed' ? const Color(0xFF0D7C4D) : const Color(0xFF2563EB),
          ),
        );
      }
    } catch (e) {
      debugPrint('Error updating task: $e');
    }
  }

  Color _getWasteColor(String wasteType) {
    switch (wasteType.toLowerCase()) {
      case 'organic waste':
        return const Color(0xFF10B981);
      case 'plastic & polythene':
        return const Color(0xFF3B82F6);
      case 'paper & cardboard':
        return const Color(0xFFF59E0B);
      case 'glass & metal':
        return const Color(0xFF8B5CF6);
      default:
        return const Color(0xFF64748B);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    final primaryColor = _C.green;

    final inProgressCount = _tasks.where((t) => t.status.toLowerCase() == 'in progress').length;
    final completedCount = _tasks.where((t) => t.status.toLowerCase() == 'completed').length;
    final scheduledCount = _tasks.where((t) => t.status.toLowerCase() == 'scheduled').length;

    return Scaffold(
      backgroundColor: _C.bg,
      appBar: AppBar(
        title: Row(
          children: [
            const Icon(Icons.local_shipping_rounded, color: Colors.white, size: 24),
            const SizedBox(width: 8),
            Text(t('collector_portal'), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 19)),
          ],
        ),
        backgroundColor: isShiftActive ? _C.greenDark : const Color(0xFF334155),
        foregroundColor: Colors.white,
        elevation: 0,
        actions: [
          DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: MyApp.of(context).currentLocale,
              icon: const Icon(Icons.language, color: Colors.white, size: 20),
              dropdownColor: Colors.white,
              items: const [
                DropdownMenuItem(value: 'en', child: Text('EN', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.black87))),
                DropdownMenuItem(value: 'si', child: Text('සිං', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.black87))),
                DropdownMenuItem(value: 'ta', child: Text('தம', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.black87))),
              ],
              onChanged: (val) {
                if (val != null) MyApp.of(context).setLocale(val);
              },
            ),
          ),
          IconButton(
            icon: const Icon(Icons.logout_rounded),
            tooltip: t('log_out'),
            onPressed: () async {
              LiveGpsService.setGpsActive(_selectedTruck, false);
              await Supabase.instance.client.auth.signOut();
              if (context.mounted) {
                Navigator.of(context).pushAndRemoveUntil(
                  MaterialPageRoute(builder: (_) => const LoginScreen()),
                  (route) => false,
                );
              }
            },
          )
        ],
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        child: Column(
          children: [
            // 1. Shift Control & Live GPS Telemetry Card
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: isShiftActive
                      ? [_C.greenDark, const Color(0xFF0B6B4A)]
                      : [const Color(0xFF334155), const Color(0xFF1E293B)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: const BorderRadius.only(
                  bottomLeft: Radius.circular(28),
                  bottomRight: Radius.circular(28),
                ),
                boxShadow: [
                  BoxShadow(color: Colors.black.withOpacity(0.12), blurRadius: 18, offset: const Offset(0, 6)),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Collector Identity Row
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 48,
                            height: 48,
                            decoration: BoxDecoration(
                              color: Colors.white.withOpacity(0.2),
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white30, width: 2),
                            ),
                            alignment: Alignment.center,
                            child: Text(
                              _collectorName.isNotEmpty ? _collectorName[0].toUpperCase() : 'C',
                              style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: Colors.white),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _collectorName,
                                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Colors.white),
                              ),
                              Text(
                                'Badge: $_collectorBadge • ${_collectorEmail}',
                                style: TextStyle(fontSize: 12, color: Colors.white.withOpacity(0.85), fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                        ],
                      ),

                      // Start / End Shift Switch
                      Column(
                        children: [
                          Switch(
                            value: isShiftActive,
                            activeColor: const Color(0xFF34D399),
                            activeTrackColor: Colors.white.withOpacity(0.3),
                            onChanged: _onShiftChanged,
                          ),
                          Text(
                            isShiftActive ? t('shift_active') : t('shift_not_started'),
                            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Colors.white),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  // Assigned Truck Selector
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: Colors.white.withOpacity(0.2)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.fire_truck_rounded, color: Colors.white, size: 20),
                            const SizedBox(width: 8),
                            Text(
                              '${t('assigned_truck')}:',
                              style: const TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                        DropdownButtonHideUnderline(
                          child: DropdownButton<String>(
                            value: _selectedTruck,
                            dropdownColor: const Color(0xFF1E293B),
                            icon: const Icon(Icons.arrow_drop_down, color: Colors.white),
                            style: const TextStyle(fontWeight: FontWeight.w900, color: Colors.white, fontSize: 14),
                            items: const [
                              DropdownMenuItem(value: 'TRK-001', child: Text('TRK-001 (North)')),
                              DropdownMenuItem(value: 'TRK-002', child: Text('TRK-002 (South)')),
                              DropdownMenuItem(value: 'TRK-003', child: Text('TRK-003 (East)')),
                              DropdownMenuItem(value: 'TRK-004', child: Text('TRK-004 (West)')),
                            ],
                            onChanged: (val) {
                              if (val != null && val != _selectedTruck) {
                                if (isShiftActive && isGpsSharing) {
                                  LiveGpsService.setGpsActive(_selectedTruck, false);
                                  LiveGpsService.setGpsActive(val, true);
                                }
                                setState(() => _selectedTruck = val);
                                _fetchAssignedTasks(silent: true);
                              }
                            },
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Live GPS Radar Banner (when shift is active)
                  if (isShiftActive) ...[
                    const SizedBox(height: 14),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: isGpsSharing ? const Color(0xFF047857) : Colors.black26,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: isGpsSharing ? const Color(0xFF34D399) : Colors.white24,
                          width: 1.5,
                        ),
                      ),
                      child: Column(
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  Container(
                                    width: 12,
                                    height: 12,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: isGpsSharing ? const Color(0xFF34D399) : Colors.grey,
                                      boxShadow: isGpsSharing
                                          ? [const BoxShadow(color: Color(0xFF34D399), blurRadius: 10, spreadRadius: 2)]
                                          : null,
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        isGpsSharing ? t('gps_active') : t('gps_offline'),
                                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13, color: Colors.white),
                                      ),
                                      Text(
                                        t('broadcasting_gps'),
                                        style: TextStyle(fontSize: 11, color: Colors.white.withOpacity(0.85)),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              Switch(
                                value: isGpsSharing,
                                activeColor: const Color(0xFF34D399),
                                onChanged: _onGpsToggle,
                              ),
                            ],
                          ),
                          if (isGpsSharing) ...[
                            const SizedBox(height: 8),
                            const Divider(color: Colors.white24, height: 12),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text('📍 Gampaha Municipal Boundary (7.0873° N, 79.9934° E)',
                                    style: TextStyle(fontSize: 11, color: Colors.white.withOpacity(0.9), fontWeight: FontWeight.w500)),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                  decoration: BoxDecoration(color: Colors.white.withOpacity(0.2), borderRadius: BorderRadius.circular(8)),
                                  child: const Text('26 km/h', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.white)),
                                ),
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),

            // 2. Quick Task Status Stats
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
              child: Row(
                children: [
                  Expanded(
                    child: _buildMetricTile('Total Routes', '${_tasks.length}', Icons.alt_route_rounded, const Color(0xFF10B981)),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricTile('In Progress', '$inProgressCount', Icons.local_shipping_outlined, const Color(0xFF3B82F6)),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _buildMetricTile('Completed', '$completedCount', Icons.check_circle_outline_rounded, const Color(0xFF0D7C4D)),
                  ),
                ],
              ),
            ),

            // 3. Section Header
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 10),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.assignment_turned_in_rounded, color: _C.green, size: 24),
                      const SizedBox(width: 8),
                      Text(
                        t('assigned_routes'),
                        style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800, color: _C.ink),
                      ),
                    ],
                  ),
                  IconButton(
                    icon: const Icon(Icons.refresh_rounded, color: _C.green, size: 22),
                    tooltip: 'Refresh Routes',
                    onPressed: () => _fetchAssignedTasks(),
                  ),
                ],
              ),
            ),

            // 4. Assigned Routes & Dates List
            _isLoadingTasks
                ? const Padding(
                    padding: EdgeInsets.all(40),
                    child: Center(child: CircularProgressIndicator(color: _C.green)),
                  )
                : _tasks.isEmpty
                    ? Container(
                        margin: const EdgeInsets.all(20),
                        padding: const EdgeInsets.all(28),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                          boxShadow: [
                            BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 12),
                          ],
                        ),
                        child: Column(
                          children: [
                            const Icon(Icons.calendar_today_rounded, size: 48, color: Color(0xFF94A3B8)),
                            const SizedBox(height: 12),
                            Text(
                              t('no_assigned_routes'),
                              textAlign: TextAlign.center,
                              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: _C.ink),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'When the Admin assigns collection schedules to your name or truck, they will appear here live.',
                              textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 12.5, color: _C.muted, height: 1.35),
                            ),
                          ],
                        ),
                      )
                    : ListView.separated(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(20, 0, 20, 100),
                        itemCount: _tasks.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 14),
                        itemBuilder: (context, idx) {
                          return _buildTaskCard(_tasks[idx], t);
                        },
                      ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const RoutesMapScreen(isStandalone: true)),
          );
        },
        backgroundColor: _C.green,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.map_rounded),
        label: Text(t('view_live_map'), style: const TextStyle(fontWeight: FontWeight.w800)),
      ),
    );
  }

  Widget _buildMetricTile(String title, String val, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 10, offset: const Offset(0, 3)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(val, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: color)),
              Icon(icon, size: 18, color: color),
            ],
          ),
          const SizedBox(height: 2),
          Text(title, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: _C.muted)),
        ],
      ),
    );
  }

  Widget _buildTaskCard(CollectorTaskItem task, String Function(String) t) {
    final isCompleted = task.status.toLowerCase() == 'completed';
    final isInProgress = task.status.toLowerCase() == 'in progress';
    final wasteColor = _getWasteColor(task.wasteType);

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: isInProgress ? Border.all(color: const Color(0xFF3B82F6), width: 1.5) : null,
        boxShadow: [
          BoxShadow(
            color: isInProgress ? const Color(0xFF3B82F6).withOpacity(0.12) : Colors.black.withOpacity(0.05),
            blurRadius: 14,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Top Row: Date & Status Pill
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.event_available_rounded, size: 14, color: _C.greenDark),
                    const SizedBox(width: 5),
                    Text(
                      task.date,
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: _C.ink),
                    ),
                  ],
                ),
              ),

              // Status Pill
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: isCompleted
                      ? const Color(0xFFD1FAE5)
                      : isInProgress
                          ? const Color(0xFFDBEAFE)
                          : const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  task.status,
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w800,
                    color: isCompleted
                        ? const Color(0xFF065F46)
                        : isInProgress
                            ? const Color(0xFF1E40AF)
                            : const Color(0xFF92400E),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // Division / Route Title
          Text(
            task.division,
            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: _C.ink),
          ),
          const SizedBox(height: 6),

          // Waste Type & Truck Row
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: wasteColor.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: wasteColor.withOpacity(0.3)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(width: 8, height: 8, decoration: BoxDecoration(color: wasteColor, shape: BoxShape.circle)),
                    const SizedBox(width: 5),
                    Text(task.wasteType, style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: wasteColor)),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '🚛 ${task.truck}',
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF475569)),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '⏰ ${task.timeSlot}',
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: Color(0xFF475569)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Action Buttons Row
          Row(
            children: [
              if (!isCompleted && !isInProgress) ...[
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () => _updateTaskStatus(task, 'In Progress'),
                    icon: const Icon(Icons.play_arrow_rounded, size: 18),
                    label: Text(t('start_route'), style: const TextStyle(fontWeight: FontWeight.w800)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: _C.green,
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      padding: const EdgeInsets.symmetric(vertical: 10),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
              ],

              if (isInProgress) ...[
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: () => _updateTaskStatus(task, 'Completed'),
                    icon: const Icon(Icons.check_circle_rounded, size: 18),
                    label: Text(t('mark_completed'), style: const TextStyle(fontWeight: FontWeight.w800)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF0D7C4D),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      padding: const EdgeInsets.symmetric(vertical: 10),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
              ],

              // View Route on Map
              ElevatedButton.icon(
                onPressed: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const RoutesMapScreen(isStandalone: true)),
                  );
                },
                icon: const Icon(Icons.map_outlined, size: 16),
                label: Text(t('navigate')),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFFF1F5F9),
                  foregroundColor: _C.ink,
                  elevation: 0,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
