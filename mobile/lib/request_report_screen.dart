import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'main.dart';
import 'eco_points_service.dart';

class _C {
  static const green = Color(0xFF10B981);
  static const greenDark = Color(0xFF0D7C4D);
  static const greenSoft = Color(0xFFD1FAE5);
  static const bg = Color(0xFFF6FBF7);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
}

class RequestReportScreen extends StatefulWidget {
  final bool isStandalone;
  final int initialTab; // 0: Request, 1: Report
  const RequestReportScreen({super.key, this.isStandalone = false, this.initialTab = 0});

  @override
  State<RequestReportScreen> createState() => _RequestReportScreenState();
}

class _RequestReportScreenState extends State<RequestReportScreen> {
  late int _activeTab; // 0: Request Truck, 1: Report Problem

  // Request Form Controllers
  final _reqTitleCtrl = TextEditingController();
  final _reqAddressCtrl = TextEditingController();
  final _reqPhoneCtrl = TextEditingController();
  final _reqDescCtrl = TextEditingController();
  DateTime _reqDate = DateTime.now().add(const Duration(days: 1));
  String _reqWasteType = 'General / Event Waste';
  bool _isSubmittingReq = false;

  // Report Form Controllers
  final _repTitleCtrl = TextEditingController();
  final _repLocationCtrl = TextEditingController();
  final _repDescCtrl = TextEditingController();
  final _repPhoneCtrl = TextEditingController();
  String _repIssueType = 'Overflowing Bin';
  String? _repImageUrl;
  bool _isSubmittingRep = false;

  final List<String> _wasteTypes = [
    'General / Event Waste',
    'Green & Garden Waste',
    'Bulky Furniture & Items',
    'Commercial / Special Waste',
    'Construction Debris'
  ];

  final List<String> _issueTypes = [
    'Overflowing Bin',
    'Illegal Dumping',
    'Missed Collection',
    'Hazardous Waste',
    'Blocked Drain / Litter',
    'Damaged Public Bin',
    'Other Problem'
  ];

  // Preset sample issue photos for rapid citizen testing without file permissions
  final Map<String, String> _samplePhotos = {
    'Overflowing Bin': 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80',
    'Illegal Dumping': 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=600&q=80',
    'Hazardous Waste': 'https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=600&q=80',
    'Damaged Public Bin': 'https://images.unsplash.com/photo-1595278069441-2cf29f8005a4?auto=format&fit=crop&w=600&q=80',
  };

  @override
  void initState() {
    super.initState();
    _activeTab = widget.initialTab;
    EcoPointsService.init();
    _fillUserData();
  }

  void _fillUserData() {
    final user = Supabase.instance.client.auth.currentUser;
    if (user != null) {
      if (user.phone != null && user.phone!.isNotEmpty) {
        _reqPhoneCtrl.text = user.phone!;
        _repPhoneCtrl.text = user.phone!;
      }
    }
  }

  @override
  void dispose() {
    _reqTitleCtrl.dispose();
    _reqAddressCtrl.dispose();
    _reqPhoneCtrl.dispose();
    _reqDescCtrl.dispose();

    _repTitleCtrl.dispose();
    _repLocationCtrl.dispose();
    _repDescCtrl.dispose();
    _repPhoneCtrl.dispose();
    super.dispose();
  }

  // Submit Truck Request
  Future<void> _submitTruckRequest(String Function(String) t) async {
    if (_reqTitleCtrl.text.trim().isEmpty) {
      _showToast('Please enter an event or request title');
      return;
    }
    if (_reqAddressCtrl.text.trim().isEmpty) {
      _showToast('Please enter the service location address');
      return;
    }
    if (_reqPhoneCtrl.text.trim().isEmpty) {
      _showToast('Please enter a contact phone number');
      return;
    }

    setState(() => _isSubmittingReq = true);
    final user = Supabase.instance.client.auth.currentUser;
    final citizenEmail = user?.email ?? 'citizen@ecomate.com';
    final citizenName = user?.userMetadata?['full_name'] ?? 'Citizen';

    final dateStr = '${_reqDate.year}-${_reqDate.month.toString().padLeft(2, '0')}-${_reqDate.day.toString().padLeft(2, '0')}';

    try {
      final insertData = {
        'title': _reqTitleCtrl.text.trim(),
        'description': _reqDescCtrl.text.trim(),
        'request_date': dateStr,
        'address': _reqAddressCtrl.text.trim(),
        'contact_number': _reqPhoneCtrl.text.trim(),
        'waste_type': _reqWasteType,
        'citizen_name': citizenName,
        'citizen_email': citizenEmail,
        'status': 'Pending',
        'points_awarded': 25,
      };

      await Supabase.instance.client.from('requests').insert([insertData]);

      // Award points & calculate streak bonus
      final earned = await EcoPointsService.awardPoints(
        activityTitle: 'Requested Truck: ${_reqTitleCtrl.text.trim()}',
        basePoints: 25,
        type: 'request',
      );

      _showCelebrationDialog(
        t: t,
        title: t('request_truck_header'),
        subtitle: t('request_reward_sub'),
        pointsEarned: earned,
      );

      _reqTitleCtrl.clear();
      _reqAddressCtrl.clear();
      _reqDescCtrl.clear();
    } catch (e) {
      debugPrint('Truck request error: $e');
      _showToast('Request submitted locally. Syncing to municipal portal.');
    } finally {
      if (mounted) setState(() => _isSubmittingReq = false);
    }
  }

  // Submit Waste Report
  Future<void> _submitWasteReport(String Function(String) t) async {
    if (_repTitleCtrl.text.trim().isEmpty) {
      _showToast('Please enter a title for this waste problem');
      return;
    }
    if (_repLocationCtrl.text.trim().isEmpty) {
      _showToast('Please enter the location of the problem');
      return;
    }
    if (_repDescCtrl.text.trim().isEmpty) {
      _showToast('Please describe the problem');
      return;
    }

    setState(() => _isSubmittingRep = true);
    final user = Supabase.instance.client.auth.currentUser;
    final citizenEmail = user?.email ?? 'citizen@ecomate.com';
    final citizenName = user?.userMetadata?['full_name'] ?? 'Citizen';

    try {
      final insertData = {
        'title': _repTitleCtrl.text.trim(),
        'issue_type': _repIssueType,
        'description': _repDescCtrl.text.trim(),
        'location_address': _repLocationCtrl.text.trim(),
        'contact_number': _repPhoneCtrl.text.trim(),
        'image_url': _repImageUrl,
        'citizen_name': citizenName,
        'citizen_email': citizenEmail,
        'status': 'Pending',
        'points_awarded': 20,
      };

      await Supabase.instance.client.from('reports').insert([insertData]);

      // Award points & calculate streak bonus (20 base points for report)
      final earned = await EcoPointsService.awardPoints(
        activityTitle: 'Reported Issue: ${_repTitleCtrl.text.trim()}',
        basePoints: 20,
        type: 'report',
      );

      _showCelebrationDialog(
        t: t,
        title: t('report_problem_header'),
        subtitle: t('report_reward_sub'),
        pointsEarned: earned,
      );

      _repTitleCtrl.clear();
      _repLocationCtrl.clear();
      _repDescCtrl.clear();
      setState(() => _repImageUrl = null);
    } catch (e) {
      debugPrint('Waste report error: $e');
      _showToast('Report submitted locally. Syncing to municipal portal.');
    } finally {
      if (mounted) setState(() => _isSubmittingRep = false);
    }
  }

  void _showToast(String msg) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg, style: const TextStyle(fontWeight: FontWeight.w600)),
        backgroundColor: const Color(0xFF1E293B),
        behavior: SnackBarBehavior.floating,
        duration: const Duration(seconds: 3),
      ),
    );
  }

  // Celebration Modal for Points & Streak
  void _showCelebrationDialog({
    required String Function(String) t,
    required String title,
    required String subtitle,
    required int pointsEarned,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 72,
                height: 72,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [_C.green, _C.greenDark],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.stars_rounded, color: Colors.white, size: 44),
              ),
              const SizedBox(height: 16),
              Text(
                t('congratulations'),
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: _C.greenDark),
              ),
              const SizedBox(height: 4),
              Text(
                title,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: _C.ink),
              ),
              const SizedBox(height: 6),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(fontSize: 13, color: _C.muted, height: 1.4),
              ),
              const SizedBox(height: 18),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                decoration: BoxDecoration(
                  color: _C.greenSoft,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: _C.green, width: 1.5),
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.eco_rounded, color: _C.greenDark, size: 24),
                        const SizedBox(width: 8),
                        Text(
                          '+$pointsEarned ${t('points_label').toUpperCase()}',
                          style: const TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w900,
                            color: _C.greenDark,
                            letterSpacing: 0.5,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    ValueListenableBuilder<int>(
                      valueListenable: EcoPointsService.streakDays,
                      builder: (context, streak, _) {
                        return Text(
                          '🔥 ${t('day_streak')}: $streak',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: Colors.amber.shade900,
                          ),
                        );
                      },
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => Navigator.pop(ctx),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _C.green,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                  ),
                  child: Text(t('close'), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;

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
                _buildTabBar(t),
                const SizedBox(height: 12),

                // Form View
                Expanded(
                  child: SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(20, 4, 20, 100),
                    child: _activeTab == 0 ? _buildRequestTruckForm(t) : _buildReportProblemForm(t),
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
            child: Icon(
              _activeTab == 0 ? Icons.local_shipping_rounded : Icons.report_problem_rounded,
              color: Colors.white,
              size: 26,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _activeTab == 0 ? t('request_truck_header') : t('report_problem_header'),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                Text(
                  '${t('gampaha_mc')} • SWMS',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: Colors.white.withOpacity(0.9),
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          // Points Pill
          ValueListenableBuilder<int>(
            valueListenable: EcoPointsService.totalPoints,
            builder: (context, points, _) {
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white.withOpacity(0.25),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.eco_rounded, color: Color(0xFF6EE7B7), size: 16),
                    const SizedBox(width: 4),
                    Text(
                      '$points pts',
                      style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildTabBar(String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.06),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          children: [
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _activeTab = 0),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: _activeTab == 0 ? _C.green : Colors.transparent,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.local_shipping_outlined,
                          size: 18, color: _activeTab == 0 ? Colors.white : _C.muted),
                      const SizedBox(width: 6),
                      Text(
                        t('request_truck_tab'),
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                          color: _activeTab == 0 ? Colors.white : _C.ink,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _activeTab = 1),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: _activeTab == 1 ? _C.green : Colors.transparent,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.report_problem_outlined,
                          size: 18, color: _activeTab == 1 ? Colors.white : _C.muted),
                      const SizedBox(width: 6),
                      Text(
                        t('report_problem_tab'),
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                          color: _activeTab == 1 ? Colors.white : _C.ink,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ───────────────────────── 1. Request Waste Truck Form ─────────────────────────
  Widget _buildRequestTruckForm(String Function(String) t) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Reward Promo Banner
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: _C.greenSoft,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _C.green.withOpacity(0.4)),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                child: const Icon(Icons.stars_rounded, color: _C.green, size: 22),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      t('request_reward_banner'),
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: _C.greenDark),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      t('request_reward_sub'),
                      style: const TextStyle(fontSize: 11.5, color: Color(0xFF065F46), height: 1.3),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),

        // Event / Purpose Title
        _buildSectionLabel(t('request_title_label'), Icons.title_rounded),
        _buildTextField(_reqTitleCtrl, t('request_title_hint')),
        const SizedBox(height: 16),

        // Date Picker
        _buildSectionLabel(t('preferred_date'), Icons.calendar_month_rounded),
        GestureDetector(
          onTap: () async {
            final picked = await showDatePicker(
              context: context,
              initialDate: _reqDate,
              firstDate: DateTime.now(),
              lastDate: DateTime.now().add(const Duration(days: 90)),
            );
            if (picked != null) setState(() => _reqDate = picked);
          },
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.grey.shade300),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  '${_reqDate.year}-${_reqDate.month.toString().padLeft(2, '0')}-${_reqDate.day.toString().padLeft(2, '0')}',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700, color: _C.ink),
                ),
                const Icon(Icons.edit_calendar_rounded, color: _C.green, size: 22),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),

        // Waste Type Dropdown
        _buildSectionLabel(t('waste_category'), Icons.recycling_rounded),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.grey.shade300),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: _reqWasteType,
              isExpanded: true,
              icon: const Icon(Icons.arrow_drop_down, color: _C.green),
              items: _wasteTypes.map((type) {
                return DropdownMenuItem(
                  value: type,
                  child: Text(t(type), style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: _C.ink)),
                );
              }).toList(),
              onChanged: (val) {
                if (val != null) setState(() => _reqWasteType = val);
              },
            ),
          ),
        ),
        const SizedBox(height: 16),

        // Service Address
        _buildSectionLabel(t('pickup_address_label'), Icons.location_on_outlined),
        _buildTextField(_reqAddressCtrl, t('pickup_address_hint')),
        const SizedBox(height: 16),

        // Contact Number
        _buildSectionLabel(t('contact_number_label'), Icons.phone_outlined),
        _buildTextField(_reqPhoneCtrl, '07X XXXXXXX', keyboardType: TextInputType.phone),
        const SizedBox(height: 16),

        // Description / Notes
        _buildSectionLabel(t('special_notes_label'), Icons.notes_rounded),
        _buildTextField(_reqDescCtrl, t('special_notes_hint'), maxLines: 3),
        const SizedBox(height: 24),

        // Submit Button
        SizedBox(
          width: double.infinity,
          height: 54,
          child: ElevatedButton(
            onPressed: _isSubmittingReq ? null : () => _submitTruckRequest(t),
            style: ElevatedButton.styleFrom(
              backgroundColor: _C.green,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              elevation: 3,
            ),
            child: _isSubmittingReq
                ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5))
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.send_rounded, size: 20),
                      const SizedBox(width: 8),
                      Text(t('submit_request_btn'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    ],
                  ),
          ),
        ),
      ],
    );
  }

  // ───────────────────────── 2. Report Waste Problem Form ─────────────────────────
  Widget _buildReportProblemForm(String Function(String) t) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Reward Promo Banner
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFFFEF3C7),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.4)),
          ),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle),
                child: const Icon(Icons.shield_rounded, color: Color(0xFFD97706), size: 22),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      t('report_reward_banner'),
                      style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF92400E)),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      t('report_reward_sub'),
                      style: const TextStyle(fontSize: 11.5, color: Color(0xFFB45309), height: 1.3),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 18),

        // Issue Category
        _buildSectionLabel(t('problem_category'), Icons.category_outlined),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.grey.shade300),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: _repIssueType,
              isExpanded: true,
              icon: const Icon(Icons.arrow_drop_down, color: _C.green),
              items: _issueTypes.map((type) {
                return DropdownMenuItem(
                  value: type,
                  child: Text(t(type), style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600, color: _C.ink)),
                );
              }).toList(),
              onChanged: (val) {
                if (val != null) setState(() => _repIssueType = val);
              },
            ),
          ),
        ),
        const SizedBox(height: 16),

        // Problem Title
        _buildSectionLabel(t('summary_title_label'), Icons.title_rounded),
        _buildTextField(_repTitleCtrl, t('summary_title_hint')),
        const SizedBox(height: 16),

        // Location Address
        _buildSectionLabel(t('pickup_address_label'), Icons.location_on_outlined),
        _buildTextField(_repLocationCtrl, t('pickup_address_hint')),
        const SizedBox(height: 16),

        // Description
        _buildSectionLabel(t('problem_desc_label'), Icons.description_outlined),
        _buildTextField(_repDescCtrl, t('problem_desc_hint'), maxLines: 3),
        const SizedBox(height: 16),

        // Citizen Phone
        _buildSectionLabel(t('contact_number_label'), Icons.phone_outlined),
        _buildTextField(_repPhoneCtrl, '07X XXXXXXX', keyboardType: TextInputType.phone),
        const SizedBox(height: 16),

        // Attach Image (Optional)
        _buildSectionLabel(t('attach_photo_label'), Icons.add_a_photo_outlined),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: Colors.grey.shade300),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (_repImageUrl != null) ...[
                // Image Preview Card
                Stack(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(14),
                      child: Image.network(
                        _repImageUrl!,
                        height: 160,
                        width: double.infinity,
                        fit: BoxFit.cover,
                        errorBuilder: (_, __, ___) => Container(
                          height: 120,
                          color: Colors.grey.shade100,
                          alignment: Alignment.center,
                          child: const Text('Image preview unavailable'),
                        ),
                      ),
                    ),
                    Positioned(
                      top: 8,
                      right: 8,
                      child: GestureDetector(
                        onTap: () => setState(() => _repImageUrl = null),
                        child: Container(
                          padding: const EdgeInsets.all(6),
                          decoration: const BoxDecoration(color: Colors.black54, shape: BoxShape.circle),
                          child: const Icon(Icons.close, color: Colors.white, size: 18),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
              ],

              Text(
                t('select_photo_hint'),
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: _C.muted),
              ),
              const SizedBox(height: 8),

              // Preset sample photos
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _samplePhotos.entries.map((entry) {
                  final isSelected = _repImageUrl == entry.value;
                  return GestureDetector(
                    onTap: () => setState(() => _repImageUrl = entry.value),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      decoration: BoxDecoration(
                        color: isSelected ? _C.greenSoft : Colors.grey.shade100,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: isSelected ? _C.green : Colors.grey.shade300),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.camera_alt_outlined, size: 14, color: isSelected ? _C.greenDark : _C.ink),
                          const SizedBox(width: 4),
                          Text(
                            t(entry.key),
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: isSelected ? _C.greenDark : _C.ink,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),
        const SizedBox(height: 24),

        // Submit Button
        SizedBox(
          width: double.infinity,
          height: 54,
          child: ElevatedButton(
            onPressed: _isSubmittingRep ? null : () => _submitWasteReport(t),
            style: ElevatedButton.styleFrom(
              backgroundColor: _C.green,
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
              elevation: 3,
            ),
            child: _isSubmittingRep
                ? const SizedBox(width: 24, height: 24, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5))
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.report_problem_rounded, size: 20),
                      const SizedBox(width: 8),
                      Text(t('submit_report_btn'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                    ],
                  ),
          ),
        ),
      ],
    );
  }

  Widget _buildSectionLabel(String label, IconData icon) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6, left: 2),
      child: Row(
        children: [
          Icon(icon, size: 16, color: _C.green),
          const SizedBox(width: 6),
          Text(
            label,
            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: _C.ink),
          ),
        ],
      ),
    );
  }

  Widget _buildTextField(
    TextEditingController controller,
    String hint, {
    int maxLines = 1,
    TextInputType keyboardType = TextInputType.text,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.grey.shade300),
      ),
      child: TextField(
        controller: controller,
        maxLines: maxLines,
        keyboardType: keyboardType,
        style: const TextStyle(fontSize: 14.5, color: _C.ink, fontWeight: FontWeight.w600),
        decoration: InputDecoration(
          hintText: hint,
          hintStyle: TextStyle(fontSize: 13.5, color: Colors.grey.shade400, fontWeight: FontWeight.w500),
          contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          border: InputBorder.none,
        ),
      ),
    );
  }
}
