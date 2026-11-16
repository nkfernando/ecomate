import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'main.dart';
import 'routes_map_screen.dart';

// Brand Color Palette matching Citizen Portal
class _C {
  static const green = Color(0xFF10B981);
  static const greenDark = Color(0xFF0D7C4D);
  static const greenLight = Color(0xFFD1FAE5);
  static const bg = Color(0xFFF6FBF7);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
  static const cardBg = Colors.white;
}

class WasteSchedule {
  final String id;
  final String division;
  final String date; // 'YYYY-MM-DD'
  final String timeSlot;
  final String wasteType;
  final String truck;
  final String collector;
  final String status;

  WasteSchedule({
    required this.id,
    required this.division,
    required this.date,
    required this.timeSlot,
    required this.wasteType,
    required this.truck,
    required this.collector,
    required this.status,
  });

  factory WasteSchedule.fromJson(Map<String, dynamic> json) {
    String rawDate = json['date']?.toString() ?? json['schedule_date']?.toString() ?? '';
    if (rawDate.contains('T')) {
      rawDate = rawDate.split('T').first;
    } else if (rawDate.contains(' ')) {
      rawDate = rawDate.split(' ').first;
    }

    return WasteSchedule(
      id: json['id']?.toString() ?? '',
      division: json['division']?.toString() ?? 'Gampaha',
      date: rawDate.trim(),
      timeSlot: json['time_slot']?.toString() ?? json['time']?.toString() ?? '08:00 AM - 11:30 AM',
      wasteType: json['waste_type']?.toString() ?? json['wasteType']?.toString() ?? 'General Waste',
      truck: json['truck']?.toString() ?? json['truck_id']?.toString() ?? 'TRK-001',
      collector: json['collector']?.toString() ?? json['driver']?.toString() ?? 'Municipal Team',
      status: json['status']?.toString() ?? 'Scheduled',
    );
  }
}

class ScheduleCalendarScreen extends StatefulWidget {
  final bool isStandalone;
  final DateTime? initialDate;
  const ScheduleCalendarScreen({super.key, this.isStandalone = false, this.initialDate});

  @override
  State<ScheduleCalendarScreen> createState() => _ScheduleCalendarScreenState();
}

class _ScheduleCalendarScreenState extends State<ScheduleCalendarScreen> {
  List<WasteSchedule> _schedules = [];
  bool _isLoading = true;
  String _lastSyncTime = '';
  RealtimeChannel? _subscription;
  Timer? _refreshTimer;

  // Selected date and calendar state
  late DateTime _selectedDate;
  late DateTime _displayedMonth;
  String _selectedDivision = 'All';
  bool _showAllDates = false;

  final List<String> _divisions = [
    'All',
    'Gampaha North',
    'Gampaha South',
    'Gampaha East',
    'Gampaha West',
    'Miriswatta',
    'Yakkala'
  ];

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _selectedDate = widget.initialDate != null
        ? DateTime(widget.initialDate!.year, widget.initialDate!.month, widget.initialDate!.day)
        : DateTime(now.year, now.month, now.day);
    _displayedMonth = DateTime(_selectedDate.year, _selectedDate.month, 1);
    _lastSyncTime = _formatTime(now);

    _fetchSchedules();
    _setupRealtimeSubscription();

    // Active polling fallback every 3s to guarantee real-time updates without delay
    _refreshTimer = Timer.periodic(const Duration(seconds: 3), (timer) {
      if (mounted) {
        _fetchSchedules(silent: true);
      } else {
        timer.cancel();
      }
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    if (_subscription != null) {
      Supabase.instance.client.removeChannel(_subscription!);
    }
    super.dispose();
  }

  String _formatDateStr(DateTime dt) {
    return '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';
  }

  String _formatTime(DateTime dt) {
    final hour = dt.hour % 12 == 0 ? 12 : dt.hour % 12;
    final period = dt.hour >= 12 ? 'PM' : 'AM';
    return '${hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')} $period';
  }

  Future<void> _fetchSchedules({bool silent = false}) async {
    try {
      final res = await Supabase.instance.client
          .from('schedules')
          .select('*');

      if (mounted) {
        final previousIds = _schedules.map((s) => s.id).toSet();
        final List<WasteSchedule> newList;
        if (res.isNotEmpty) {
          newList = (res as List)
              .map((row) => WasteSchedule.fromJson(row as Map<String, dynamic>))
              .toList();
          newList.sort((a, b) => a.date.compareTo(b.date));
        } else {
          newList = [];
        }

        // Check if there are newly added schedules
        final newlyAdded = newList.where((s) => !previousIds.contains(s.id)).toList();
        if (newlyAdded.isNotEmpty && previousIds.isNotEmpty) {
          // A new schedule was added via admin! Switch date to the new schedule
          final newest = newlyAdded.last;
          final parsed = DateTime.tryParse(newest.date);
          if (parsed != null) {
            _selectedDate = parsed;
            _displayedMonth = DateTime(parsed.year, parsed.month, 1);
            _showAllDates = false;
          }
        } else if (_schedules.isEmpty && newList.isNotEmpty && widget.initialDate == null) {
          // Initial load: If today has no schedules, auto-focus nearest upcoming date
          final todayStr = _formatDateStr(DateTime.now());
          final hasToday = newList.any((s) => s.date == todayStr);
          if (!hasToday) {
            final upcoming = newList.where((s) => s.date.compareTo(todayStr) >= 0).toList();
            final target = upcoming.isNotEmpty ? upcoming.first : newList.last;
            final parsed = DateTime.tryParse(target.date);
            if (parsed != null) {
              _selectedDate = parsed;
              _displayedMonth = DateTime(parsed.year, parsed.month, 1);
            }
          }
        }

        setState(() {
          _schedules = newList;
          _lastSyncTime = _formatTime(DateTime.now());
          _isLoading = false;
        });
      }
    } catch (e) {
      debugPrint('Error fetching schedules from Supabase: $e');
      if (mounted && !silent) setState(() => _isLoading = false);
    }
  }

  void _setupRealtimeSubscription() {
    try {
      _subscription = Supabase.instance.client
          .channel('public:schedules-mobile-live')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'schedules',
            callback: (payload) {
              if (mounted) {
                _fetchSchedules();

                // If a new schedule is added, auto-select its date so user sees it right away!
                if (payload.newRecord.isNotEmpty) {
                  final raw = payload.newRecord['date']?.toString() ??
                      payload.newRecord['schedule_date']?.toString();
                  if (raw != null) {
                    final clean = raw.split('T').first.split(' ').first;
                    final parsed = DateTime.tryParse(clean);
                    if (parsed != null) {
                      setState(() {
                        _selectedDate = parsed;
                        _displayedMonth = DateTime(parsed.year, parsed.month, 1);
                        _showAllDates = false;
                      });
                    }
                  }
                }

                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      '⚡ Schedule updated in real time!',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    backgroundColor: _C.greenDark,
                    duration: Duration(seconds: 2),
                    behavior: SnackBarBehavior.floating,
                  ),
                );
              }
            },
          )
          .subscribe();
    } catch (e) {
      debugPrint('Supabase realtime subscription error: $e');
    }
  }

  Color _getWasteColor(String wasteType) {
    final lower = wasteType.toLowerCase();
    if (lower.contains('organic')) return const Color(0xFF10B981);
    if (lower.contains('plastic')) return const Color(0xFF3B82F6);
    if (lower.contains('paper')) return const Color(0xFFF59E0B);
    if (lower.contains('glass') || lower.contains('metal')) return const Color(0xFF8B5CF6);
    return const Color(0xFF64748B);
  }

  Color _getStatusBg(String status) {
    switch (status.toLowerCase()) {
      case 'completed':
        return const Color(0xFFD1FAE5);
      case 'in progress':
        return const Color(0xFFDBEAFE);
      case 'cancelled':
        return const Color(0xFFFEE2E2);
      case 'scheduled':
      default:
        return const Color(0xFFECFDF5);
    }
  }

  Color _getStatusText(String status) {
    switch (status.toLowerCase()) {
      case 'completed':
        return const Color(0xFF065F46);
      case 'in progress':
        return const Color(0xFF1E40AF);
      case 'cancelled':
        return const Color(0xFF991B1B);
      case 'scheduled':
      default:
        return const Color(0xFF047857);
    }
  }

  // Monthly navigation
  void _prevMonth() {
    setState(() {
      _displayedMonth = DateTime(_displayedMonth.year, _displayedMonth.month - 1, 1);
    });
  }

  void _nextMonth() {
    setState(() {
      _displayedMonth = DateTime(_displayedMonth.year, _displayedMonth.month + 1, 1);
    });
  }

  void _jumpToToday() {
    final now = DateTime.now();
    setState(() {
      _selectedDate = DateTime(now.year, now.month, now.day);
      _displayedMonth = DateTime(now.year, now.month, 1);
      _showAllDates = false;
    });
  }

  // Get schedules for a specific date
  List<WasteSchedule> _getSchedulesForDate(DateTime date) {
    final dateStr = _formatDateStr(date);
    return _schedules.where((s) {
      if (s.date != dateStr) return false;
      if (_selectedDivision != 'All' && s.division != _selectedDivision) return false;
      return true;
    }).toList();
  }

  // Schedules matching current display filter
  List<WasteSchedule> get _activeFilteredSchedules {
    final selectedStr = _formatDateStr(_selectedDate);
    return _schedules.where((s) {
      if (!_showAllDates && s.date != selectedStr) return false;
      if (_selectedDivision != 'All' && s.division != _selectedDivision) return false;
      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    final selectedStr = _formatDateStr(_selectedDate);

    return Scaffold(
      backgroundColor: _C.bg,
      body: Stack(
        children: [
          // Header Background Gradient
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
            child: RefreshIndicator(
              color: _C.green,
              onRefresh: _fetchSchedules,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                padding: const EdgeInsets.only(bottom: 120),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildAppBar(context, t),
                    const SizedBox(height: 12),
                    _buildCalendarCard(t),
                    const SizedBox(height: 16),
                    _buildDivisionChips(t),
                    const SizedBox(height: 16),
                    _buildSelectedDateHeader(t, selectedStr),
                    const SizedBox(height: 10),
                    _buildScheduleCardsList(t),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // App Bar / Top Section
  Widget _buildAppBar(BuildContext context, String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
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
                child: const Icon(Icons.calendar_month_rounded, color: Colors.white, size: 26),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      t('collection_calendar'),
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    Text(
                      t('gampaha_mc'),
                      style: TextStyle(
                        color: Colors.white.withOpacity(0.9),
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              // Database live sync pill
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white.withOpacity(0.25),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        color: Color(0xFF6EE7B7),
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      _lastSyncTime,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            t('calendar_subtitle'),
            style: TextStyle(
              color: Colors.white.withOpacity(0.85),
              fontSize: 12.5,
              fontWeight: FontWeight.w500,
            ),
          ),
        ],
      ),
    );
  }

  // Interactive Month Calendar Card
  Widget _buildCalendarCard(String Function(String) t) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final daysInMonth = DateTime(_displayedMonth.year, _displayedMonth.month + 1, 0).day;
    final firstWeekday = DateTime(_displayedMonth.year, _displayedMonth.month, 1).weekday; // 1 = Mon, 7 = Sun
    final offset = (firstWeekday - 1) % 7;

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: _C.cardBg,
        borderRadius: BorderRadius.circular(24),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.08),
            blurRadius: 18,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        children: [
          // Month Header & Navigation
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Text(
                    '${monthNames[_displayedMonth.month - 1]} ${_displayedMonth.year}',
                    style: const TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: _C.ink,
                    ),
                  ),
                  const SizedBox(width: 8),
                  GestureDetector(
                    onTap: _jumpToToday,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: _C.greenLight,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        t('today'),
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: _C.greenDark,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              Row(
                children: [
                  IconButton(
                    onPressed: _prevMonth,
                    icon: const Icon(Icons.chevron_left_rounded, color: _C.ink, size: 26),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                  const SizedBox(width: 14),
                  IconButton(
                    onPressed: _nextMonth,
                    icon: const Icon(Icons.chevron_right_rounded, color: _C.ink, size: 26),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Days of Week Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: const [
              _DayHeader('Mon'),
              _DayHeader('Tue'),
              _DayHeader('Wed'),
              _DayHeader('Thu'),
              _DayHeader('Fri'),
              _DayHeader('Sat'),
              _DayHeader('Sun', isWeekend: true),
            ],
          ),
          const SizedBox(height: 8),
          const Divider(height: 1, color: Color(0xFFE5E7EB)),
          const SizedBox(height: 8),

          // Grid of Days
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: 42, // 6 weeks * 7 days
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7,
              mainAxisSpacing: 6,
              crossAxisSpacing: 6,
              childAspectRatio: 0.95,
            ),
            itemBuilder: (context, index) {
              final dayNumber = index - offset + 1;
              if (dayNumber < 1 || dayNumber > daysInMonth) {
                return const SizedBox.shrink();
              }

              final cellDate = DateTime(_displayedMonth.year, _displayedMonth.month, dayNumber);
              final isToday = cellDate.year == today.year && cellDate.month == today.month && cellDate.day == today.day;
              final isSelected = !_showAllDates &&
                  cellDate.year == _selectedDate.year &&
                  cellDate.month == _selectedDate.month &&
                  cellDate.day == _selectedDate.day;

              final daySchedules = _getSchedulesForDate(cellDate);
              final hasSchedules = daySchedules.isNotEmpty;

              return GestureDetector(
                onTap: () {
                  setState(() {
                    _selectedDate = cellDate;
                    _showAllDates = false;
                  });
                },
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 180),
                  decoration: BoxDecoration(
                    color: isSelected
                        ? _C.green
                        : isToday
                            ? const Color(0xFFECFDF5)
                            : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: isSelected
                          ? _C.greenDark
                          : isToday
                              ? _C.green
                              : Colors.transparent,
                      width: isToday && !isSelected ? 1.5 : 1,
                    ),
                    boxShadow: isSelected
                        ? [
                            BoxShadow(
                              color: _C.green.withOpacity(0.35),
                              blurRadius: 8,
                              offset: const Offset(0, 3),
                            ),
                          ]
                        : null,
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(
                        '$dayNumber',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: isSelected || isToday ? FontWeight.w800 : FontWeight.w600,
                          color: isSelected
                              ? Colors.white
                              : isToday
                                  ? _C.greenDark
                                  : _C.ink,
                        ),
                      ),
                      const SizedBox(height: 3),
                      // Dot indicators for scheduled waste types
                      if (hasSchedules)
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: daySchedules.take(3).map((sch) {
                            return Container(
                              margin: const EdgeInsets.symmetric(horizontal: 1.2),
                              width: 5,
                              height: 5,
                              decoration: BoxDecoration(
                                color: isSelected ? Colors.white : _getWasteColor(sch.wasteType),
                                shape: BoxShape.circle,
                              ),
                            );
                          }).toList(),
                        )
                      else
                        const SizedBox(height: 5),
                    ],
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 8),

          // Color legend
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _LegendDot(const Color(0xFF10B981), 'Organic'),
              const SizedBox(width: 12),
              _LegendDot(const Color(0xFF3B82F6), 'Plastic'),
              const SizedBox(width: 12),
              _LegendDot(const Color(0xFFF59E0B), 'Paper'),
              const SizedBox(width: 12),
              _LegendDot(const Color(0xFF8B5CF6), 'Glass/Metal'),
            ],
          ),
        ],
      ),
    );
  }

  // Division Filter Chips
  Widget _buildDivisionChips(String Function(String) t) {
    return SizedBox(
      height: 36,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: _divisions.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (context, i) {
          final div = _divisions[i];
          final isSelected = _selectedDivision == div;
          return GestureDetector(
            onTap: () => setState(() => _selectedDivision = div),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                color: isSelected ? _C.greenDark : Colors.white,
                borderRadius: BorderRadius.circular(18),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withOpacity(isSelected ? 0.15 : 0.04),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Text(
                div == 'All' ? t('all_divisions') : div,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: isSelected ? Colors.white : _C.ink,
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  // Selected Date Header and Count
  Widget _buildSelectedDateHeader(String Function(String) t, String selectedStr) {
    final count = _activeFilteredSchedules.length;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              const Icon(Icons.event_available_rounded, color: _C.green, size: 22),
              const SizedBox(width: 8),
              Text(
                _showAllDates ? t('all_dates') : selectedStr,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: _C.ink,
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: _C.greenLight,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '$count',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: _C.greenDark,
                  ),
                ),
              ),
            ],
          ),
          GestureDetector(
            onTap: () {
              setState(() => _showAllDates = !_showAllDates);
            },
            child: Text(
              _showAllDates ? 'Selected Day' : t('all_dates'),
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: _C.green,
              ),
            ),
          ),
        ],
      ),
    );
  }

  // List of Schedule Cards for Selected Date
  Widget _buildScheduleCardsList(String Function(String) t) {
    final schedules = _activeFilteredSchedules;

    if (schedules.isEmpty) {
      return Container(
        margin: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
        padding: const EdgeInsets.all(28),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.04),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          children: [
            const Icon(Icons.calendar_today_outlined, size: 48, color: Color(0xFF94A3B8)),
            const SizedBox(height: 12),
            Text(
              t('no_schedules_day'),
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: _C.muted,
              ),
            ),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: () => setState(() => _showAllDates = true),
              child: Text(
                t('all_dates'),
                style: const TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: _C.green,
                ),
              ),
            ),
          ],
        ),
      );
    }

    return ListView.separated(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 4),
      itemCount: schedules.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (context, idx) {
        final item = schedules[idx];
        final wasteColor = _getWasteColor(item.wasteType);
        final statusBg = _getStatusBg(item.status);
        final statusText = _getStatusText(item.status);

        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withOpacity(0.06),
                blurRadius: 14,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Division & Status Row
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    item.division,
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w800,
                      color: _C.ink,
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: statusBg,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      item.status,
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: statusText,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // Waste Type and Time Slot Badges
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                    decoration: BoxDecoration(
                      color: wasteColor.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: wasteColor,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          item.wasteType,
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: wasteColor,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 10),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.access_time_rounded, size: 16, color: _C.muted),
                      const SizedBox(width: 4),
                      Text(
                        item.timeSlot,
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: _C.muted,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),

              // Details Grid: Date, Truck, Collector
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    _InfoCell(Icons.calendar_today_rounded, 'Date', item.date),
                    _InfoCell(Icons.local_shipping_outlined, t('truck'), item.truck),
                    _InfoCell(Icons.person_outline_rounded, t('collector'), item.collector),
                  ],
                ),
              ),
              const SizedBox(height: 12),

              // Action: View on Map
              GestureDetector(
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (_) => const RoutesMapScreen(isStandalone: true),
                    ),
                  );
                },
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  decoration: BoxDecoration(
                    color: _C.greenLight,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.map_outlined, size: 18, color: _C.greenDark),
                      const SizedBox(width: 6),
                      Text(
                        t('view_on_map'),
                        style: const TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: _C.greenDark,
                        ),
                      ),
                      const SizedBox(width: 4),
                      const Icon(Icons.chevron_right_rounded, size: 18, color: _C.greenDark),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _DayHeader extends StatelessWidget {
  final String label;
  final bool isWeekend;
  const _DayHeader(this.label, {this.isWeekend = false});

  @override
  Widget build(BuildContext context) {
    return Text(
      label,
      style: TextStyle(
        fontSize: 11.5,
        fontWeight: FontWeight.w700,
        color: isWeekend ? const Color(0xFFEF4444) : _C.muted,
      ),
    );
  }
}

class _LegendDot extends StatelessWidget {
  final Color color;
  final String label;
  const _LegendDot(this.color, this.label);

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 6, height: 6, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 4),
        Text(label, style: const TextStyle(fontSize: 10.5, color: _C.muted, fontWeight: FontWeight.w600)),
      ],
    );
  }
}

class _InfoCell extends StatelessWidget {
  final IconData icon;
  final String title;
  final String val;
  const _InfoCell(this.icon, this.title, this.val);

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 13, color: _C.muted),
            const SizedBox(width: 3),
            Text(title, style: const TextStyle(fontSize: 10.5, color: _C.muted, fontWeight: FontWeight.w600)),
          ],
        ),
        const SizedBox(height: 2),
        Text(val, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _C.ink)),
      ],
    );
  }
}
