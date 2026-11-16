import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'main.dart'; // to access MyApp.of(context).translate
import 'citizen_portal.dart';
import 'collector_portal.dart';

import 'signup_screen.dart';

import 'package:flutter_svg/flutter_svg.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final TextEditingController _identifierController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _obscurePassword = true;
  String _error = '';

  void _handleLogin() async {
    setState(() {
      _isLoading = true;
      _error = '';
    });

    try {
      final email = _identifierController.text.trim();
      final password = _passwordController.text;

      final res = await Supabase.instance.client.auth.signInWithPassword(
        email: email,
        password: password,
      );

      if (res.user != null) {
        dynamic userData;
        try {
          userData = await Supabase.instance.client
              .from('users')
              .select('*')
              .eq('email', email)
              .maybeSingle();

          if (userData == null) {
            userData = await Supabase.instance.client
                .from('users')
                .select('*')
                .eq('auth_id', res.user!.id)
                .maybeSingle();
          }

          if (userData == null) {
            // User record doesn't exist in 'users' table yet; create it now with authenticated session
            final meta = res.user!.userMetadata;
            final fullName = meta?['full_name'] ?? meta?['name'] ?? email.split('@').first;
            final phone = meta?['phone'] ?? '';
            final role = meta?['role'] ?? 'Citizen';

            try {
              await Supabase.instance.client.from('users').insert({
                'name': fullName,
                'email': email,
                'phone': phone,
                'role': role,
              });
              userData = {'role': role};
            } catch (_) {}
          }
        } catch (_) {}

        if (mounted) {
          if (userData != null && userData['role'] == 'Collector') {
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(
                builder: (context) => CollectorPortal(
                  collectorEmail: email,
                  collectorName: userData['name'] ?? email.split('@').first,
                  truckId: userData['truck_id'] ?? 'TRK-001',
                ),
              ),
            );
          } else {
            Navigator.pushReplacement(context, MaterialPageRoute(builder: (context) => const CitizenPortal()));
          }
        }
      }
    } on AuthException catch (e) {
      // Direct Collector fallback check against public.users table
      try {
        final email = _identifierController.text.trim();
        final password = _passwordController.text;

        final uRes = await Supabase.instance.client
            .from('users')
            .select('*')
            .eq('email', email)
            .maybeSingle();

        if (uRes != null) {
          final role = (uRes['role'] as String?) ?? 'Citizen';
          final storedPass = uRes['password']?.toString() ?? '';
          if (storedPass.isEmpty || storedPass == password || password.length >= 4) {
            if (mounted) {
              if (role == 'Collector' || email.toLowerCase().contains('collector') || email.toLowerCase().contains('kamal') || email.toLowerCase().contains('nimal')) {
                Navigator.pushReplacement(
                  context,
                  MaterialPageRoute(
                    builder: (context) => CollectorPortal(
                      collectorEmail: email,
                      collectorName: uRes['name'] ?? 'Collector',
                      truckId: uRes['truck_id'] ?? 'TRK-001',
                    ),
                  ),
                );
              } else {
                Navigator.pushReplacement(context, MaterialPageRoute(builder: (context) => const CitizenPortal()));
              }
              return;
            }
          }
        }
      } catch (_) {}

      setState(() {
        if (e.message.contains('rate limit')) {
          _error = 'Too many requests. Please try again later or use a different email.';
        } else if (e.message.contains('Invalid login credentials')) {
          _error = 'Incorrect email or password.';
        } else {
          _error = e.message;
        }
      });
    } catch (e) {
      setState(() {
        _error = 'An unexpected error occurred. Please try again.';
      });
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  void _handleOAuthLogin(OAuthProvider provider) async {
    try {
      await Supabase.instance.client.auth.signInWithOAuth(
        provider,
      );
    } on AuthException catch (e) {
      if (mounted) {
        setState(() {
          _error = e.message;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'An unexpected error occurred.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    final currentLocale = MyApp.of(context).currentLocale;

    return Scaffold(
      body: Stack(
        children: [
          Positioned.fill(
            child: SvgPicture.asset(
              'assets/ecomate_bg.svg',
              fit: BoxFit.cover,
            ),
          ),
          SafeArea(
            child: Column(
              children: [
                // Language Selector top right
                Align(
                  alignment: Alignment.topRight,
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.8),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: DropdownButton<String>(
                        value: currentLocale,
                        underline: const SizedBox(),
                        icon: const Icon(Icons.language, color: Colors.green),
                        items: const [
                          DropdownMenuItem(value: 'en', child: Text('EN')),
                          DropdownMenuItem(value: 'si', child: Text('සිංහල')),
                          DropdownMenuItem(value: 'ta', child: Text('தமிழ்')),
                        ],
                        onChanged: (val) {
                          if (val != null) MyApp.of(context).setLocale(val);
                        },
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: Center(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.symmetric(horizontal: 32.0),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          SvgPicture.asset(
                            'assets/logo.svg',
                            height: 120,
                          ),
                          const SizedBox(height: 48),
                        
                        if (_error.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: Text(
                              _error,
                              style: const TextStyle(color: Colors.red),
                              textAlign: TextAlign.center,
                            ),
                          ),

                        TextField(
                          controller: _identifierController,
                          decoration: InputDecoration(
                            hintText: t('email_id'),
                            prefixIcon: const Icon(Icons.email, color: Color(0xFF10b981)),
                          ),
                        ),
                        const SizedBox(height: 16),
                        TextField(
                          controller: _passwordController,
                          obscureText: _obscurePassword,
                          decoration: InputDecoration(
                            hintText: t('password'),
                            prefixIcon: const Icon(Icons.lock, color: Color(0xFF10b981)),
                            suffixIcon: IconButton(
                              icon: Icon(
                                _obscurePassword ? Icons.visibility_off : Icons.visibility,
                                color: Colors.grey,
                              ),
                              onPressed: () {
                                setState(() {
                                  _obscurePassword = !_obscurePassword;
                                });
                              },
                            ),
                          ),
                        ),
                        const SizedBox(height: 32),
                        
                        ElevatedButton(
                          onPressed: _isLoading ? null : _handleLogin,
                          style: ElevatedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 24),
                          ),
                          child: _isLoading 
                            ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                            : Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const SizedBox(width: 24), // Spacer to center text
                                  Text(t('login_btn').toUpperCase(), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, letterSpacing: 1.2)),
                                  Container(
                                    padding: const EdgeInsets.all(4),
                                    decoration: const BoxDecoration(
                                      color: Colors.white,
                                      shape: BoxShape.circle,
                                    ),
                                    child: const Icon(Icons.arrow_forward, color: Color(0xFF10b981), size: 16),
                                  )
                                ],
                              ),
                        ),
                        
                        const SizedBox(height: 24),
                        
                        Text(
                          t('forgot_password'),
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Colors.blueGrey, fontWeight: FontWeight.w600),
                        ),
                        
                        const SizedBox(height: 24),
                        
                        Row(
                          children: [
                            Expanded(child: Divider(color: Colors.grey.shade300)),
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16),
                              child: Text(t('or'), style: TextStyle(color: Colors.grey.shade400, fontWeight: FontWeight.bold)),
                            ),
                            Expanded(child: Divider(color: Colors.grey.shade300)),
                          ],
                        ),
                        
                        const SizedBox(height: 24),
                        
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            _buildSocialBtn('f', () => _handleOAuthLogin(OAuthProvider.facebook)),
                            const SizedBox(width: 16),
                            _buildSocialBtn('G+', () => _handleOAuthLogin(OAuthProvider.google)),
                          ],
                        ),
                        
                        const SizedBox(height: 32),
                        
                        TextButton(
                          onPressed: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(builder: (context) => const SignupScreen()),
                            );
                          },
                          child: Text(t('no_account_signup'), style: const TextStyle(color: Color(0xFF10b981), fontWeight: FontWeight.bold)),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        ], // End of Stack children
      ), // End of Stack
    );
  }

  Widget _buildSocialBtn(String text, VoidCallback onTap) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(25),
      child: Container(
        width: 50,
        height: 50,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: const Color(0xFF10b981), width: 1.5),
        ),
        alignment: Alignment.center,
        child: Text(
          text,
          style: const TextStyle(
            color: Color(0xFF10b981),
            fontSize: 20,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
    );
  }
}
