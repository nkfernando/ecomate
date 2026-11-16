import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'login_screen.dart';
import 'main.dart';
import 'eco_points_service.dart';

class _C {
  static const bg = Color(0xFFF6FAF9);
  static const ink = Color(0xFF12263F);
  static const muted = Color(0xFF6B7A8C);
  static const green = Color(0xFF12A05C);
  static const greenDark = Color(0xFF0B6B4A);
  static const greenSoft = Color(0xFFDDF5E8);
}

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();

  bool _isLoading = true;
  bool _isSaving = false;

  int _totalRequestsCount = 0;
  int _totalReportsCount = 0;

  @override
  void initState() {
    super.initState();
    EcoPointsService.init();
    _fetchProfile();
    _fetchUserStats();
  }

  Future<void> _fetchProfile() async {
    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user == null) return;

      final res = await Supabase.instance.client
          .from('users')
          .select()
          .eq('email', user.email ?? '')
          .maybeSingle();

      if (res != null) {
        _nameController.text = res['name'] ?? '';
        _emailController.text = res['email'] ?? '';
        _phoneController.text = res['phone'] ?? '';
      } else {
        _nameController.text = user.userMetadata?['full_name'] ?? user.userMetadata?['name'] ?? 'Citizen';
        _emailController.text = user.email ?? 'citizen@ecomate.com';
      }
    } catch (e) {
      debugPrint('Error fetching profile: $e');
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _fetchUserStats() async {
    try {
      final user = Supabase.instance.client.auth.currentUser;
      final email = user?.email ?? 'citizen@ecomate.com';

      final reqs = await Supabase.instance.client.from('requests').select('id');
      final reps = await Supabase.instance.client.from('reports').select('id');

      if (mounted) {
        setState(() {
          _totalRequestsCount = (reqs as List).length;
          _totalReportsCount = (reps as List).length;
        });
      }
    } catch (_) {}
  }

  Future<void> _saveProfile() async {
    if (!_formKey.currentState!.validate()) return;
    
    setState(() => _isSaving = true);
    try {
      final user = Supabase.instance.client.auth.currentUser;
      if (user == null) return;

      final name = _nameController.text.trim();
      final phone = _phoneController.text.trim();
      
      final res = await Supabase.instance.client
          .from('users')
          .select('id')
          .eq('email', user.email ?? '')
          .maybeSingle();
          
      if (res != null) {
        await Supabase.instance.client
            .from('users')
            .update({
              'name': name,
              'phone': phone,
            })
            .eq('email', user.email ?? '');
      } else {
        await Supabase.instance.client
            .from('users')
            .insert({
              'name': name,
              'email': user.email ?? '',
              'phone': phone,
              'role': 'Citizen',
            });
      }

      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Profile updated successfully!')),
        );
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error updating profile: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<void> _logout() async {
    await Supabase.instance.client.auth.signOut();
    if (mounted) {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
        (route) => false,
      );
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  String _getRank(int points, String Function(String) t) {
    if (points >= 150) return '🌟 ${t('eco_rank')}: Eco Champion';
    if (points >= 50) return '🌿 ${t('eco_rank')}: Eco Contributor';
    return '🌱 ${t('eco_rank')}: Eco Novice';
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    
    return Scaffold(
      backgroundColor: _C.bg,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_rounded, color: _C.ink),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          t('my_profile'),
          style: const TextStyle(color: _C.ink, fontWeight: FontWeight.bold),
        ),
        centerTitle: true,
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: _C.green))
          : SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 40),
              child: Column(
                children: [
                  // 1. Avatar & Rank
                  Center(
                    child: Column(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(4),
                          decoration: const BoxDecoration(
                            shape: BoxShape.circle,
                            gradient: LinearGradient(
                              colors: [Color(0xFF34D399), Color(0xFF1FA2D8)],
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                            ),
                          ),
                          child: Container(
                            padding: const EdgeInsets.all(3),
                            decoration: const BoxDecoration(
                              color: _C.bg,
                              shape: BoxShape.circle,
                            ),
                            child: CircleAvatar(
                              radius: 46,
                              backgroundColor: Colors.white,
                              child: Text(
                                _nameController.text.isNotEmpty
                                    ? _nameController.text[0].toUpperCase()
                                    : 'C',
                                style: const TextStyle(
                                  fontSize: 38,
                                  fontWeight: FontWeight.bold,
                                  color: _C.green,
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          _nameController.text.isNotEmpty ? _nameController.text : 'Citizen',
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            color: _C.ink,
                          ),
                        ),
                        const SizedBox(height: 4),
                        ValueListenableBuilder<int>(
                          valueListenable: EcoPointsService.totalPoints,
                          builder: (context, points, _) {
                            return Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                              decoration: BoxDecoration(
                                color: _C.greenSoft,
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Text(
                                _getRank(points, t),
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w800,
                                  color: _C.greenDark,
                                ),
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),

                  // 2. Eco-Points & Streak Hero Card
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      gradient: const LinearGradient(
                        colors: [_C.greenDark, _C.green],
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                      ),
                      borderRadius: BorderRadius.circular(24),
                      boxShadow: [
                        BoxShadow(
                          color: _C.greenDark.withOpacity(0.3),
                          blurRadius: 18,
                          offset: const Offset(0, 8),
                        ),
                      ],
                    ),
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  t('eco_points_title'),
                                  style: const TextStyle(fontSize: 13, color: Colors.white70, fontWeight: FontWeight.w600),
                                ),
                                const SizedBox(height: 4),
                                ValueListenableBuilder<int>(
                                  valueListenable: EcoPointsService.totalPoints,
                                  builder: (context, points, _) {
                                    return Text(
                                      '$points',
                                      style: const TextStyle(
                                        fontSize: 42,
                                        fontWeight: FontWeight.w900,
                                        color: Colors.white,
                                        height: 1,
                                      ),
                                    );
                                  },
                                ),
                              ],
                            ),

                            // Streak Pill
                            ValueListenableBuilder<int>(
                              valueListenable: EcoPointsService.streakDays,
                              builder: (context, streak, _) {
                                return Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                  decoration: BoxDecoration(
                                    color: Colors.white.withOpacity(0.2),
                                    borderRadius: BorderRadius.circular(18),
                                    border: Border.all(color: Colors.white.withOpacity(0.3)),
                                  ),
                                  child: Column(
                                    children: [
                                      const Icon(Icons.local_fire_department_rounded, color: Color(0xFFFDE047), size: 28),
                                      const SizedBox(height: 2),
                                      Text(
                                        '🔥 ${t('day_streak')}: $streak',
                                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: Colors.white),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.12),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            children: [
                              const Icon(Icons.info_outline_rounded, color: Colors.white, size: 16),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  t('report_reward_sub'),
                                  style: const TextStyle(color: Colors.white, fontSize: 11.5, height: 1.3),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),

                  // 3. User Statistics Grid
                  Row(
                    children: [
                      Expanded(
                        child: _buildStatTile(
                          t('requests_made'),
                          '$_totalRequestsCount',
                          Icons.local_shipping_outlined,
                          const Color(0xFF2563EB),
                          const Color(0xFFDBEAFE),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildStatTile(
                          t('reports_filed'),
                          '$_totalReportsCount',
                          Icons.report_problem_outlined,
                          const Color(0xFFD97706),
                          const Color(0xFFFEF3C7),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 20),

                  // 4. Earned Badges
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(22),
                      boxShadow: [
                        BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 14, offset: const Offset(0, 4)),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.military_tech_rounded, color: _C.green, size: 22),
                            const SizedBox(width: 8),
                            Text(t('earned_badges'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: _C.ink)),
                          ],
                        ),
                        const SizedBox(height: 12),
                        ValueListenableBuilder<List<String>>(
                          valueListenable: EcoPointsService.badges,
                          builder: (context, badgesList, _) {
                            if (badgesList.isEmpty) {
                              return Padding(
                                padding: const EdgeInsets.all(8),
                                child: Text(t('no_badges'), style: const TextStyle(color: _C.muted, fontSize: 13)),
                              );
                            }
                            return Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: badgesList.map((badge) {
                                return Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: _C.greenSoft,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(color: _C.green.withOpacity(0.3)),
                                  ),
                                  child: Text(
                                    badge,
                                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: _C.greenDark),
                                  ),
                                );
                              }).toList(),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),

                  // 5. Points Activity History
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(22),
                      boxShadow: [
                        BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 14, offset: const Offset(0, 4)),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(t('points_ledger'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: _C.ink)),
                            const Icon(Icons.history_edu_rounded, color: _C.muted, size: 20),
                          ],
                        ),
                        const SizedBox(height: 12),
                        ValueListenableBuilder<List<PointsHistoryItem>>(
                          valueListenable: EcoPointsService.history,
                          builder: (context, hist, _) {
                            if (hist.isEmpty) {
                              return Padding(
                                padding: const EdgeInsets.all(12),
                                child: Text(t('no_points_activity'), style: const TextStyle(color: _C.muted, fontSize: 13)),
                              );
                            }
                            return ListView.separated(
                              shrinkWrap: true,
                              physics: const NeverScrollableScrollPhysics(),
                              itemCount: hist.take(5).length,
                              separatorBuilder: (_, __) => const Divider(height: 16),
                              itemBuilder: (context, idx) {
                                final h = hist[idx];
                                return Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            h.title,
                                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: _C.ink),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            '${h.date.year}-${h.date.month.toString().padLeft(2, '0')}-${h.date.day.toString().padLeft(2, '0')}',
                                            style: const TextStyle(fontSize: 11, color: _C.muted),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: _C.greenSoft,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        '+${h.points} ${t('points_label')}',
                                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: _C.greenDark),
                                      ),
                                    ),
                                  ],
                                );
                              },
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),

                  // 6. Edit Profile Form
                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(24),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.04),
                          blurRadius: 16,
                          offset: const Offset(0, 4),
                        ),
                      ],
                    ),
                    child: Form(
                      key: _formKey,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t('personal_details'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: _C.ink)),
                          const SizedBox(height: 14),
                          _buildTextField(t('full_name'), _nameController, icon: Icons.person_outline_rounded),
                          _buildTextField(t('email_address'), _emailController, readOnly: true, icon: Icons.email_outlined),
                          _buildTextField(t('phone_number'), _phoneController, icon: Icons.phone_outlined),
                          
                          const SizedBox(height: 10),
                          
                          SizedBox(
                            width: double.infinity,
                            height: 52,
                            child: ElevatedButton(
                              onPressed: _isSaving ? null : _saveProfile,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: _C.green,
                                foregroundColor: Colors.white,
                                elevation: 0,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                              ),
                              child: _isSaving
                                  ? const SizedBox(
                                      height: 24,
                                      width: 24,
                                      child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                                    )
                                  : Text(
                                      t('save_profile_btn'),
                                      style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.bold),
                                    ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  
                  const SizedBox(height: 20),
                  
                  // Logout Button
                  TextButton.icon(
                    onPressed: _logout,
                    icon: const Icon(Icons.logout_rounded, color: Colors.redAccent),
                    label: Text(
                      t('log_out'),
                      style: const TextStyle(
                        color: Colors.redAccent,
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _buildStatTile(String label, String value, IconData icon, Color color, Color bg) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(color: Colors.black.withOpacity(0.04), blurRadius: 12, offset: const Offset(0, 4)),
        ],
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(14)),
            child: Icon(icon, color: color, size: 22),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: _C.ink)),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: _C.muted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTextField(String label, TextEditingController controller, {bool readOnly = false, IconData? icon}) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontWeight: FontWeight.bold, color: _C.ink, fontSize: 13.5)),
        const SizedBox(height: 6),
        TextFormField(
          controller: controller,
          readOnly: readOnly,
          style: TextStyle(color: readOnly ? _C.muted : _C.ink, fontWeight: FontWeight.w600, fontSize: 14),
          decoration: InputDecoration(
            prefixIcon: icon != null ? Icon(icon, color: _C.green, size: 20) : null,
            filled: true,
            fillColor: readOnly ? Colors.grey.shade100 : Colors.white,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: Colors.grey.shade300)),
            enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: Colors.grey.shade300)),
            focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: _C.green, width: 2)),
          ),
          validator: (val) {
            if (!readOnly && (val == null || val.trim().isEmpty)) {
              return 'This field is required';
            }
            return null;
          },
        ),
        const SizedBox(height: 14),
      ],
    );
  }
}
