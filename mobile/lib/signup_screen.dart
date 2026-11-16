import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'main.dart'; // For translations

class SignupScreen extends StatefulWidget {
  const SignupScreen({super.key});

  @override
  State<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends State<SignupScreen> {
  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  final TextEditingController _confirmPasswordController = TextEditingController();
  final TextEditingController _phoneController = TextEditingController();
  bool _isLoading = false;
  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  String _error = '';

  Future<void> _handleSignup() async {
    setState(() {
      _isLoading = true;
      _error = '';
    });

    try {
      final name = _nameController.text.trim();
      final email = _emailController.text.trim();
      final password = _passwordController.text;
      final confirmPassword = _confirmPasswordController.text;
      final phone = _phoneController.text.trim();

      if (name.isEmpty || email.isEmpty || password.isEmpty || confirmPassword.isEmpty) {
        throw Exception("Please fill all required fields.");
      }

      if (password != confirmPassword) {
        throw Exception("Passwords do not match.");
      }

      final AuthResponse res = await Supabase.instance.client.auth.signUp(
        email: email,
        password: password,
        data: {
          'name': name,
          'full_name': name,
          'phone': phone,
          'role': 'Citizen',
        },
      );

      if (res.user != null) {
        // Attempt to create user record in 'users' table
        try {
          await Supabase.instance.client.from('users').insert({
            'name': name,
            'email': email,
            'phone': phone,
            'role': 'Citizen',
          });
        } catch (_) {
          // If RLS blocks unauthenticated insert or trigger handled it,
          // user metadata is safely stored in auth.users and synced on login.
        }

        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              backgroundColor: Color(0xFF10b981),
              content: Text('Account created! Please log in.'),
            ),
          );
          Navigator.pop(context);
        }
      }
    } on AuthException catch (e) {
      setState(() {
        if (e.message.contains('rate limit')) {
          _error = 'Too many requests. Please try again later or use a different email.';
        } else if (e.message.contains('already registered')) {
          _error = 'An account with this email already exists.';
        } else {
          _error = e.message;
        }
      });
    } catch (e) {
      setState(() {
        // Strip out 'Exception: ' prefix if present
        _error = e.toString().replaceFirst('Exception: ', '');
      });
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    return Scaffold(
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        title: Text(t('create_account'), style: const TextStyle(color: Color(0xFF10b981), fontWeight: FontWeight.bold)),
        backgroundColor: Colors.transparent,
        elevation: 0,
        iconTheme: const IconThemeData(color: Color(0xFF10b981)),
      ),
      body: Stack(
        children: [
          Positioned.fill(
            child: SvgPicture.asset(
              'assets/ecomate_bg.svg',
              fit: BoxFit.cover,
            ),
          ),
          SafeArea(
            child: Center(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 32.0),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    SvgPicture.asset(
                      'assets/logo.svg',
                      height: 100,
                    ),
                    const SizedBox(height: 32),
                  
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
                    controller: _nameController,
                    decoration: InputDecoration(
                      hintText: t('full_name'),
                      prefixIcon: const Icon(Icons.person, color: Color(0xFF10b981)),
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _emailController,
                    decoration: InputDecoration(
                      hintText: t('email_id'),
                      prefixIcon: const Icon(Icons.email, color: Color(0xFF10b981)),
                    ),
                  ),
                  const SizedBox(height: 16),
                  TextField(
                    controller: _phoneController,
                    decoration: InputDecoration(
                      hintText: t('phone_number'),
                      prefixIcon: const Icon(Icons.phone, color: Color(0xFF10b981)),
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
                  const SizedBox(height: 16),
                  TextField(
                    controller: _confirmPasswordController,
                    obscureText: _obscureConfirmPassword,
                    decoration: InputDecoration(
                      hintText: t('confirm_password'),
                      prefixIcon: const Icon(Icons.lock_outline, color: Color(0xFF10b981)),
                      suffixIcon: IconButton(
                        icon: Icon(
                          _obscureConfirmPassword ? Icons.visibility_off : Icons.visibility,
                          color: Colors.grey,
                        ),
                        onPressed: () {
                          setState(() {
                            _obscureConfirmPassword = !_obscureConfirmPassword;
                          });
                        },
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),
                  ElevatedButton(
                    onPressed: _isLoading ? null : _handleSignup,
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 24),
                    ),
                    child: _isLoading
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(
                                color: Colors.white, strokeWidth: 2))
                        : Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const SizedBox(width: 24), // Spacer to center text
                              Text(t('signup_btn').toUpperCase(), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, letterSpacing: 1.2)),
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
                  const SizedBox(height: 32),
                ],
              ), // Closes Column
            ), // Closes SingleChildScrollView
          ), // Closes Center
        ), // Closes SafeArea
        ], // End of Stack children
      ), // End of Stack
    );
  }
}
