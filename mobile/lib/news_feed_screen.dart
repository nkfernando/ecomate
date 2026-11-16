import 'dart:async';
import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'main.dart';

// Brand Color Palette matching Citizen Portal
class _C {
  static const green = Color(0xFF10B981);
  static const greenDark = Color(0xFF0D7C4D);
  static const greenLight = Color(0xFFD1FAE5);
  static const bg = Color(0xFFF6FBF7);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
}

class NewsArticle {
  final String id;
  final String title;
  final String description;
  final String tag;
  final String category;
  final String priority;
  final String author;
  final String date;
  final DateTime? createdAt;

  NewsArticle({
    required this.id,
    required this.title,
    required this.description,
    required this.tag,
    required this.category,
    required this.priority,
    required this.author,
    required this.date,
    this.createdAt,
  });

  factory NewsArticle.fromJson(Map<String, dynamic> json) {
    return NewsArticle(
      id: json['id']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      tag: json['tag']?.toString() ?? 'Notice',
      category: json['category']?.toString() ?? 'Municipal',
      priority: json['priority']?.toString() ?? 'Normal',
      author: json['author']?.toString() ?? 'Gampaha Municipal Council',
      date: json['date']?.toString() ?? '',
      createdAt: json['created_at'] != null ? DateTime.tryParse(json['created_at'].toString()) : null,
    );
  }
}

class NewsFeedScreen extends StatefulWidget {
  final bool isStandalone;
  const NewsFeedScreen({super.key, this.isStandalone = true});

  @override
  State<NewsFeedScreen> createState() => _NewsFeedScreenState();
}

class _NewsFeedScreenState extends State<NewsFeedScreen> {
  List<NewsArticle> _newsList = [];
  bool _isLoading = true;
  String _selectedTag = 'All';
  String _searchQuery = '';
  RealtimeChannel? _subscription;

  final List<String> _tags = [
    'All',
    'Notice',
    'Event',
    'Urgent',
    'Alert',
    'Maintenance',
  ];

  @override
  void initState() {
    super.initState();
    _fetchNews();
    _setupRealtimeSubscription();
  }

  @override
  void dispose() {
    if (_subscription != null) {
      Supabase.instance.client.removeChannel(_subscription!);
    }
    super.dispose();
  }

  Future<void> _fetchNews() async {
    try {
      final res = await Supabase.instance.client
          .from('news')
          .select('*')
          .order('created_at', ascending: false);

      if (mounted) {
        setState(() {
          if (res.isNotEmpty) {
            _newsList = (res as List)
                .map((row) => NewsArticle.fromJson(row as Map<String, dynamic>))
                .toList();
          } else {
            _newsList = [];
          }
          _isLoading = false;
        });
      }
    } catch (e) {
      debugPrint('Error fetching news from Supabase: $e');
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _setupRealtimeSubscription() {
    try {
      _subscription = Supabase.instance.client
          .channel('public:news-realtime')
          .onPostgresChanges(
            event: PostgresChangeEvent.all,
            schema: 'public',
            table: 'news',
            callback: (payload) {
              if (mounted) {
                _fetchNews();
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: const Text(
                      '📢 New announcement received in real time!',
                      style: TextStyle(fontWeight: FontWeight.bold),
                    ),
                    backgroundColor: _C.greenDark,
                    duration: const Duration(seconds: 2),
                    behavior: SnackBarBehavior.floating,
                  ),
                );
              }
            },
          )
          .subscribe();
    } catch (e) {
      debugPrint('Realtime news subscription error: $e');
    }
  }

  Color _getTagAccentColor(String tag) {
    switch (tag.toLowerCase()) {
      case 'urgent':
        return const Color(0xFFEF4444);
      case 'alert':
        return const Color(0xFFF59E0B);
      case 'event':
        return const Color(0xFF3B82F6);
      case 'maintenance':
        return const Color(0xFF8B5CF6);
      case 'notice':
      default:
        return _C.green;
    }
  }

  Color _getTagBgColor(String tag) {
    switch (tag.toLowerCase()) {
      case 'urgent':
        return const Color(0xFFFFF5F5);
      case 'alert':
        return const Color(0xFFFFFBEF);
      case 'event':
        return const Color(0xFFEFF6FF);
      case 'maintenance':
        return const Color(0xFFF5F3FF);
      case 'notice':
      default:
        return const Color(0xFFF0FDF4);
    }
  }

  IconData _getTagIcon(String tag) {
    switch (tag.toLowerCase()) {
      case 'urgent':
        return Icons.priority_high_rounded;
      case 'alert':
        return Icons.warning_amber_rounded;
      case 'event':
        return Icons.celebration_outlined;
      case 'maintenance':
        return Icons.build_circle_outlined;
      case 'notice':
      default:
        return Icons.campaign_rounded;
    }
  }

  List<NewsArticle> get _filteredNews {
    return _newsList.where((item) {
      if (_selectedTag != 'All' && item.tag.toLowerCase() != _selectedTag.toLowerCase()) {
        return false;
      }
      if (_searchQuery.trim().isNotEmpty) {
        final q = _searchQuery.toLowerCase();
        final matchesTitle = item.title.toLowerCase().contains(q);
        final matchesDesc = item.description.toLowerCase().contains(q);
        final matchesCat = item.category.toLowerCase().contains(q);
        if (!matchesTitle && !matchesDesc && !matchesCat) return false;
      }
      return true;
    }).toList();
  }

  void _showArticleDetail(NewsArticle article) {
    final t = MyApp.of(context).translate;
    final accent = _getTagAccentColor(article.tag);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return Container(
          padding: const EdgeInsets.fromLTRB(24, 16, 24, 32),
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.only(
              topLeft: Radius.circular(28),
              topRight: Radius.circular(28),
            ),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 48,
                  height: 5,
                  decoration: BoxDecoration(
                    color: Colors.grey.shade300,
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
              const SizedBox(height: 20),

              // Tag & Date Row
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(
                      color: accent.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(_getTagIcon(article.tag), size: 16, color: accent),
                        const SizedBox(width: 6),
                        Text(
                          article.tag,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: accent,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Text(
                    article.date,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: _C.muted,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),

              // Title
              Text(
                article.title,
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: _C.ink,
                  height: 1.3,
                ),
              ),
              const SizedBox(height: 8),

              // Category & Author
              Row(
                children: [
                  const Icon(Icons.location_city_rounded, size: 15, color: _C.muted),
                  const SizedBox(width: 4),
                  Text(
                    article.author,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: _C.muted,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Text('•', style: TextStyle(color: Colors.grey.shade400)),
                  const SizedBox(width: 8),
                  Text(
                    article.category,
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: _C.greenDark,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              const Divider(color: Color(0xFFE5E7EB)),
              const SizedBox(height: 14),

              // Full Content
              Flexible(
                child: SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
                  child: Text(
                    article.description,
                    style: const TextStyle(
                      fontSize: 15.5,
                      color: Color(0xFF374151),
                      height: 1.6,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 24),

              // Close Button
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: () => Navigator.pop(ctx),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _C.green,
                    foregroundColor: Colors.white,
                    elevation: 0,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  child: Text(
                    t('close'),
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    final articles = _filteredNews;

    return Scaffold(
      backgroundColor: _C.bg,
      body: Stack(
        children: [
          // Header curved gradient
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 200,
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
                _buildAppBar(context, t),
                const SizedBox(height: 12),
                _buildSearchBar(t),
                const SizedBox(height: 12),
                _buildTagChips(t),
                const SizedBox(height: 10),

                // News List
                Expanded(
                  child: RefreshIndicator(
                    color: _C.green,
                    onRefresh: _fetchNews,
                    child: _isLoading
                        ? const Center(
                            child: CircularProgressIndicator(color: _C.green),
                          )
                        : articles.isEmpty
                            ? _buildEmptyState(t)
                            : ListView.separated(
                                physics: const AlwaysScrollableScrollPhysics(
                                  parent: BouncingScrollPhysics(),
                                ),
                                padding: const EdgeInsets.fromLTRB(20, 10, 20, 100),
                                itemCount: articles.length,
                                separatorBuilder: (_, __) => const SizedBox(height: 14),
                                itemBuilder: (context, idx) {
                                  return _buildNewsCard(articles[idx], t);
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

  Widget _buildAppBar(BuildContext context, String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
      child: Row(
        children: [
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
            child: const Icon(Icons.campaign_rounded, color: Colors.white, size: 26),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('news_feed_title'),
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
          // Live pill
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: Colors.white.withOpacity(0.25),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 7,
                  height: 7,
                  decoration: const BoxDecoration(
                    color: Color(0xFF6EE7B7),
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 5),
                const Text(
                  'LIVE',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSearchBar(String Function(String) t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Container(
        height: 48,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.08),
              blurRadius: 14,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: TextField(
          onChanged: (val) => setState(() => _searchQuery = val),
          decoration: InputDecoration(
            hintText: 'Search news & notices...',
            hintStyle: TextStyle(color: Colors.grey.shade400, fontSize: 14),
            prefixIcon: const Icon(Icons.search_rounded, color: _C.green, size: 22),
            border: InputBorder.none,
            contentPadding: const EdgeInsets.symmetric(vertical: 14),
          ),
        ),
      ),
    );
  }

  Widget _buildTagChips(String Function(String) t) {
    return SizedBox(
      height: 36,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        itemCount: _tags.length,
        separatorBuilder: (_, __) => const SizedBox(width: 8),
        itemBuilder: (context, i) {
          final tag = _tags[i];
          final isSelected = _selectedTag == tag;

          return GestureDetector(
            onTap: () => setState(() => _selectedTag = tag),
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
                tag == 'All' ? t('all') : tag,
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

  Widget _buildNewsCard(NewsArticle item, String Function(String) t) {
    final accent = _getTagAccentColor(item.tag);
    final tint = _getTagBgColor(item.tag);
    final icon = _getTagIcon(item.tag);

    return Container(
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
            // Left Accent Color Bar
            Positioned(
              left: 0,
              top: 0,
              bottom: 0,
              child: Container(width: 5, color: accent),
            ),

            Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 16, 16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Header: Icon, Title & Tag
                  Row(
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          color: accent,
                          borderRadius: BorderRadius.circular(13),
                        ),
                        child: Icon(icon, color: Colors.white, size: 22),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 17,
                                fontWeight: FontWeight.w800,
                                color: _C.ink,
                                height: 1.25,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              '${item.date} • ${item.category}',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: _C.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.85),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          item.tag,
                          style: TextStyle(
                            fontSize: 11.5,
                            color: accent,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),

                  // Description snippet
                  Text(
                    item.description,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 14,
                      color: _C.muted,
                      height: 1.45,
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Footer: Author & Read More button
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        item.author,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: Colors.grey.shade600,
                        ),
                      ),
                      GestureDetector(
                        onTap: () => _showArticleDetail(item),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: accent.withOpacity(0.12),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                t('more_details'),
                                style: TextStyle(
                                  fontSize: 12.5,
                                  color: accent,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(width: 4),
                              Icon(Icons.chevron_right_rounded, size: 16, color: accent),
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
            const Icon(Icons.campaign_outlined, size: 54, color: Color(0xFF94A3B8)),
            const SizedBox(height: 14),
            Text(
              t('no_news_available'),
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w700,
                color: _C.muted,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Announcements published by the admin will appear here instantly.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: _C.muted),
            ),
          ],
        ),
      ),
    );
  }
}
