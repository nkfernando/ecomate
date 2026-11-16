import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'live_gps_service.dart';
import 'main.dart';

class CollectionPoint {
  final int id;
  final String name;
  final String division;
  final String status; // 'Collected', 'In Progress', 'Pending'
  final String time;
  final double lat;
  final double lng;

  const CollectionPoint({
    required this.id,
    required this.name,
    required this.division,
    required this.status,
    required this.time,
    required this.lat,
    required this.lng,
  });
}

class RoutesMapScreen extends StatefulWidget {
  final bool isStandalone;
  const RoutesMapScreen({super.key, this.isStandalone = false});

  @override
  State<RoutesMapScreen> createState() => _RoutesMapScreenState();
}

class _RoutesMapScreenState extends State<RoutesMapScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _pulseController;
  late final Animation<double> _pulseAnimation;

  // Active map viewport state: Gampaha Municipal Council center
  double _centerLat = 7.0917;
  double _centerLng = 79.9997;
  double _zoom = 13.5;

  Offset _startFocalPoint = Offset.zero;
  Offset _lastFocalPoint = Offset.zero;
  double _startZoom = 13.5;

  String _selectedDivision = 'All';
  CollectionPoint? _selectedPoint;
  bool _isPanelExpanded = false;

  // Gampaha Municipal Council Collection Points with true GPS Coordinates
  final List<CollectionPoint> _points = const [
    CollectionPoint(
      id: 1,
      name: 'Gampaha Market & Bus Terminal',
      division: 'Gampaha South',
      status: 'Collected',
      time: '07:30 AM',
      lat: 7.0917,
      lng: 79.9997,
    ),
    CollectionPoint(
      id: 2,
      name: 'Bandarawatta Public Bin Hub',
      division: 'Gampaha South',
      status: 'Collected',
      time: '08:15 AM',
      lat: 7.0850,
      lng: 79.9910,
    ),
    CollectionPoint(
      id: 3,
      name: 'Miriswatta Commercial Bins',
      division: 'Gampaha South',
      status: 'In Progress',
      time: 'Next Stop (~10 min)',
      lat: 7.0810,
      lng: 80.0150,
    ),
    CollectionPoint(
      id: 4,
      name: 'Yakkala Road Residential Point',
      division: 'Gampaha South',
      status: 'Pending',
      time: '09:30 AM',
      lat: 7.0890,
      lng: 80.0350,
    ),
    CollectionPoint(
      id: 5,
      name: 'Asgiriya Community Center Bins',
      division: 'Gampaha North',
      status: 'In Progress',
      time: 'Current Stop',
      lat: 7.1080,
      lng: 80.0020,
    ),
    CollectionPoint(
      id: 6,
      name: 'Gampaha District General Hospital',
      division: 'Gampaha North',
      status: 'Pending',
      time: '10:45 AM',
      lat: 7.0980,
      lng: 80.0070,
    ),
    CollectionPoint(
      id: 7,
      name: 'Oruthota Road Green Waste Point',
      division: 'Gampaha North',
      status: 'Pending',
      time: '11:30 AM',
      lat: 7.1150,
      lng: 80.0140,
    ),
  ];

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat();
    _pulseAnimation = CurvedAnimation(
      parent: _pulseController,
      curve: Curves.easeOut,
    );
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  List<CollectionPoint> get _filteredPoints {
    if (_selectedDivision == 'All') return _points;
    return _points.where((p) => p.division == _selectedDivision).toList();
  }

  // ─── Geo to Screen Coordinate Conversion ───
  Offset _latLngToScreen(double lat, double lng, Size size) {
    final zInt = _zoom.round().clamp(10, 17);
    final s = math.pow(2.0, _zoom - zInt);
    final scaleZ = math.pow(2.0, zInt) * 256.0;

    final sinLat = math.sin(lat * math.pi / 180.0).clamp(-0.9999, 0.9999);
    final x = (lng + 180.0) / 360.0 * scaleZ;
    final y = (0.5 - math.log((1.0 + sinLat) / (1.0 - sinLat)) / (4.0 * math.pi)) * scaleZ;

    final sinCenterLat = math.sin(_centerLat * math.pi / 180.0).clamp(-0.9999, 0.9999);
    final centerX = (_centerLng + 180.0) / 360.0 * scaleZ;
    final centerY = (0.5 - math.log((1.0 + sinCenterLat) / (1.0 - sinCenterLat)) / (4.0 * math.pi)) * scaleZ;

    return Offset(
      size.width / 2.0 + (x - centerX) * s,
      size.height / 2.0 + (y - centerY) * s,
    );
  }

  // ─── Build Visible Full-Screen OSM Tiles ───
  List<Widget> _buildVisibleTiles(Size size) {
    final zInt = _zoom.round().clamp(10, 17);
    final s = math.pow(2.0, _zoom - zInt);
    final tileSize = 256.0 * s;
    final scaleZ = math.pow(2.0, zInt) * 256.0;

    final sinCenterLat = math.sin(_centerLat * math.pi / 180.0).clamp(-0.9999, 0.9999);
    final centerX = (_centerLng + 180.0) / 360.0 * scaleZ;
    final centerY = (0.5 - math.log((1.0 + sinCenterLat) / (1.0 - sinCenterLat)) / (4.0 * math.pi)) * scaleZ;

    final minTileX = ((centerX - (size.width / 2.0) / s) / 256.0).floor();
    final maxTileX = ((centerX + (size.width / 2.0) / s) / 256.0).floor();
    final minTileY = ((centerY - (size.height / 2.0) / s) / 256.0).floor();
    final maxTileY = ((centerY + (size.height / 2.0) / s) / 256.0).floor();

    final maxTileIndex = (1 << zInt) - 1;
    final List<Widget> tileWidgets = [];

    for (int tx = minTileX; tx <= maxTileX; tx++) {
      for (int ty = minTileY; ty <= maxTileY; ty++) {
        if (ty < 0 || ty > maxTileIndex) continue;
        final wrappedTx = ((tx % (maxTileIndex + 1)) + (maxTileIndex + 1)) % (maxTileIndex + 1);

        final screenX = size.width / 2.0 + (tx * 256.0 - centerX) * s;
        final screenY = size.height / 2.0 + (ty * 256.0 - centerY) * s;

        tileWidgets.add(
          Positioned(
            left: screenX,
            top: screenY,
            width: tileSize.ceilToDouble() + 1.0,
            height: tileSize.ceilToDouble() + 1.0,
            child: _buildTile(zInt, wrappedTx, ty),
          ),
        );
      }
    }

    return tileWidgets;
  }

  // ─── Gesture Handlers ───
  void _onScaleStart(ScaleStartDetails details) {
    _startFocalPoint = details.focalPoint;
    _lastFocalPoint = details.focalPoint;
    _startZoom = _zoom;
  }

  void _onScaleUpdate(ScaleUpdateDetails details) {
    setState(() {
      // 1. Zoom
      if (details.scale != 1.0) {
        final zoomDelta = math.log(details.scale) / math.ln2;
        _zoom = (_startZoom + zoomDelta).clamp(11.0, 16.5);
      }

      // 2. Pan (drag)
      final delta = details.focalPoint - _lastFocalPoint;
      _lastFocalPoint = details.focalPoint;

      final zInt = _zoom.round().clamp(10, 17);
      final s = math.pow(2.0, _zoom - zInt);
      final scaleZ = math.pow(2.0, zInt) * 256.0;

      final dLng = -delta.dx / (scaleZ * s) * 360.0;
      _centerLng = (_centerLng + dLng).clamp(-180.0, 180.0);

      final sinCenterLat = math.sin(_centerLat * math.pi / 180.0).clamp(-0.9999, 0.9999);
      final currentWorldY = (0.5 - math.log((1.0 + sinCenterLat) / (1.0 - sinCenterLat)) / (4.0 * math.pi)) * scaleZ;
      final newWorldY = currentWorldY - (delta.dy / s);
      final yFrac = (newWorldY / scaleZ).clamp(0.0001, 0.9999);
      final n = math.pi - 2.0 * math.pi * yFrac;
      _centerLat = (180.0 / math.pi * math.atan(0.5 * (math.exp(n) - math.exp(-n)))).clamp(-85.0, 85.0);
    });
  }

  void _zoomIn() {
    setState(() {
      _zoom = (_zoom + 0.6).clamp(11.0, 16.5);
    });
  }

  void _zoomOut() {
    setState(() {
      _zoom = (_zoom - 0.6).clamp(11.0, 16.5);
    });
  }

  void _centerOnGampaha() {
    setState(() {
      _centerLat = 7.0917;
      _centerLng = 79.9997;
      _zoom = 13.5;
      _selectedPoint = null;
    });
  }

  Widget _mapControlButton({
    required IconData icon,
    required String tooltip,
    required VoidCallback onTap,
    Color color = const Color(0xFF1E293B),
  }) {
    return Material(
      color: Colors.white,
      elevation: 4,
      shadowColor: Colors.black.withOpacity(0.2),
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          width: 42,
          height: 42,
          alignment: Alignment.center,
          child: Icon(icon, color: color, size: 22),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = MyApp.of(context).translate;
    final currentLocale = MyApp.of(context).currentLocale;

    return ValueListenableBuilder<Map<String, bool>>(
      valueListenable: LiveGpsService.activeTrucksGps,
      builder: (context, gpsMap, _) {
        final isTrk002Active = gpsMap['TRK-002'] ?? false;
        final isTrk001Active = gpsMap['TRK-001'] ?? false;
        final anyGpsActive = isTrk002Active || isTrk001Active;

        return Scaffold(
          backgroundColor: const Color(0xFFF1F5F9),
          appBar: AppBar(
            backgroundColor: Colors.white,
            elevation: 0,
            leading: widget.isStandalone
                ? IconButton(
                    icon: const Icon(Icons.arrow_back_rounded, color: Color(0xFF12263F)),
                    onPressed: () => Navigator.pop(context),
                  )
                : null,
            title: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('routes'),
                  style: const TextStyle(
                    color: Color(0xFF12263F),
                    fontWeight: FontWeight.w800,
                    fontSize: 18,
                  ),
                ),
                Text(
                  '${t('gampaha_mc')} • OpenStreetMap',
                  style: const TextStyle(
                    color: Color(0xFF64748B),
                    fontSize: 11,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
            actions: [
              Container(
                margin: const EdgeInsets.only(right: 12),
                padding: const EdgeInsets.symmetric(horizontal: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: currentLocale,
                    icon: const Icon(Icons.language, color: Color(0xFF10b981), size: 18),
                    items: const [
                      DropdownMenuItem(value: 'en', child: Text('EN', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold))),
                      DropdownMenuItem(value: 'si', child: Text('සිං', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold))),
                      DropdownMenuItem(value: 'ta', child: Text('தம', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold))),
                    ],
                    onChanged: (val) {
                      if (val != null) MyApp.of(context).setLocale(val);
                    },
                  ),
                ),
              ),
            ],
          ),
          body: Stack(
            children: [
              // ─── Full-Screen OpenStreetMap Canvas (No Square Boundaries) ───
              Positioned.fill(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final size = Size(constraints.maxWidth, constraints.maxHeight);
                    return GestureDetector(
                      behavior: HitTestBehavior.opaque,
                      onScaleStart: _onScaleStart,
                      onScaleUpdate: _onScaleUpdate,
                      child: ClipRect(
                        child: Stack(
                          children: [
                            // 1. Dynamic OSM Tiles covering 100% of the mobile view
                            ..._buildVisibleTiles(size),

                            // 2. Route overlay paths drawn across geographic coordinates
                            CustomPaint(
                              size: size,
                              painter: _GeoRoutePathPainter(
                                toScreen: (lat, lng) => _latLngToScreen(lat, lng, size),
                                selectedDivision: _selectedDivision,
                              ),
                            ),

                            // 3. Collection Point Markers
                            for (final point in _filteredPoints) ...[
                              () {
                                final pos = _latLngToScreen(point.lat, point.lng, size);
                                return Positioned(
                                  left: pos.dx - 16,
                                  top: pos.dy - 32,
                                  child: GestureDetector(
                                    onTap: () {
                                      setState(() {
                                        _selectedPoint = point;
                                      });
                                    },
                                    child: _buildBinMarker(point),
                                  ),
                                );
                              }(),
                            ],

                            // 4. Live Garbage Truck Markers (ONLY if collector has GPS ON!)
                            if (isTrk002Active && (_selectedDivision == 'All' || _selectedDivision == 'Gampaha South')) ...[
                              () {
                                final pos = _latLngToScreen(7.0835, 80.0080, size);
                                return Positioned(
                                  left: pos.dx - 20,
                                  top: pos.dy - 20,
                                  child: _buildTruckMarker('TRK-002', const Color(0xFF10b981)),
                                );
                              }(),
                            ],

                            if (isTrk001Active && (_selectedDivision == 'All' || _selectedDivision == 'Gampaha North')) ...[
                              () {
                                final pos = _latLngToScreen(7.1040, 80.0045, size);
                                return Positioned(
                                  left: pos.dx - 20,
                                  top: pos.dy - 20,
                                  child: _buildTruckMarker('TRK-001', const Color(0xFF2563EB)),
                                );
                              }(),
                            ],
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),

              // ─── Floating Zoom & Center Map Controls ───
              Positioned(
                right: 14,
                top: 72,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _mapControlButton(
                      icon: Icons.add_rounded,
                      tooltip: t('zoom_in'),
                      onTap: _zoomIn,
                    ),
                    const SizedBox(height: 8),
                    _mapControlButton(
                      icon: Icons.remove_rounded,
                      tooltip: t('zoom_out'),
                      onTap: _zoomOut,
                    ),
                    const SizedBox(height: 8),
                    _mapControlButton(
                      icon: Icons.my_location_rounded,
                      tooltip: t('center_gampaha'),
                      onTap: _centerOnGampaha,
                      color: const Color(0xFF10b981),
                    ),
                  ],
                ),
              ),

              // ─── Top Filter Chips ───
              Positioned(
                top: 12,
                left: 16,
                right: 16,
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  physics: const BouncingScrollPhysics(),
                  child: Row(
                    children: [
                      _filterChip('All', t('all_divisions')),
                      const SizedBox(width: 8),
                      _filterChip('Gampaha South', '${t('south_route')} • TRK-002', color: const Color(0xFF10b981)),
                      const SizedBox(width: 8),
                      _filterChip('Gampaha North', '${t('north_route')} • TRK-001', color: const Color(0xFF2563EB)),
                    ],
                  ),
                ),
              ),

              // ─── Selected Stop Info Banner (if a marker was clicked) ───
              if (_selectedPoint != null)
                Positioned(
                  top: 64,
                  left: 16,
                  right: 64,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.12),
                          blurRadius: 16,
                          offset: const Offset(0, 4),
                        ),
                      ],
                      border: Border.all(
                        color: _selectedPoint!.status == 'Collected'
                            ? const Color(0xFF10b981)
                            : _selectedPoint!.status == 'In Progress'
                                ? const Color(0xFFF59E0B)
                                : Colors.grey.shade400,
                        width: 1.5,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: _selectedPoint!.status == 'Collected'
                                ? const Color(0xFFD1FAE5)
                                : _selectedPoint!.status == 'In Progress'
                                    ? const Color(0xFFFEF3C7)
                                    : const Color(0xFFF1F5F9),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            _selectedPoint!.status == 'Collected'
                                ? Icons.check_circle_rounded
                                : Icons.delete_outline_rounded,
                            size: 20,
                            color: _selectedPoint!.status == 'Collected'
                                ? const Color(0xFF065F46)
                                : const Color(0xFFB45309),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                _selectedPoint!.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                              ),
                              Text(
                                '${_selectedPoint!.division} • ${_selectedPoint!.status} (${_selectedPoint!.time})',
                                style: TextStyle(color: Colors.grey.shade600, fontSize: 11),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, size: 18),
                          onPressed: () => setState(() => _selectedPoint = null),
                          padding: EdgeInsets.zero,
                          constraints: const BoxConstraints(),
                        ),
                      ],
                    ),
                  ),
                ),

              // ─── OSM Attribution badge ───
              Positioned(
                right: 12,
                bottom: widget.isStandalone ? 210 : 270,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.85),
                    borderRadius: BorderRadius.circular(6),
                    boxShadow: [
                      BoxShadow(color: Colors.black.withOpacity(0.08), blurRadius: 4),
                    ],
                  ),
                  child: const Text(
                    '© OpenStreetMap contributors',
                    style: TextStyle(fontSize: 10, color: Color(0xFF475569)),
                  ),
                ),
              ),

              // ─── Bottom Truck Status & Route Card ───
              Positioned(
                left: 16,
                right: 16,
                bottom: widget.isStandalone ? 20 : 108,
                child: Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.12),
                        blurRadius: 20,
                        offset: const Offset(0, 8),
                      ),
                    ],
                  ),
                  child: !anyGpsActive
                      ? Padding(
                          padding: const EdgeInsets.all(16),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Row(
                                children: [
                                  Container(
                                    width: 44,
                                    height: 44,
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFFEF3C7),
                                      borderRadius: BorderRadius.circular(14),
                                    ),
                                    child: const Icon(Icons.satellite_alt_rounded, color: Color(0xFFD97706), size: 24),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          t('awaiting_gps'),
                                          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                        ),
                                        const SizedBox(height: 2),
                                        Text(
                                          t('awaiting_gps_desc'),
                                          style: TextStyle(color: Colors.grey.shade600, fontSize: 11),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.end,
                                children: [
                                  TextButton.icon(
                                    style: TextButton.styleFrom(
                                      foregroundColor: const Color(0xFF10b981),
                                      backgroundColor: const Color(0xFFD1FAE5),
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                                    ),
                                    icon: const Icon(Icons.play_circle_fill_rounded, size: 16),
                                    label: Text(
                                      '${t('test_gps')}: TRK-002',
                                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                                    ),
                                    onPressed: () {
                                      LiveGpsService.setGpsActive('TRK-002', true);
                                    },
                                  ),
                                ],
                              ),
                            ],
                          ),
                        )
                      : Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            // Header section
                            Padding(
                              padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Row(
                                      children: [
                                        Container(
                                          width: 44,
                                          height: 44,
                                          decoration: BoxDecoration(
                                            gradient: const LinearGradient(
                                              colors: [Color(0xFF10b981), Color(0xFF059669)],
                                              begin: Alignment.topLeft,
                                              end: Alignment.bottomRight,
                                            ),
                                            borderRadius: BorderRadius.circular(14),
                                          ),
                                          child: const Icon(Icons.local_shipping_rounded, color: Colors.white, size: 24),
                                        ),
                                        const SizedBox(width: 12),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Row(
                                                children: [
                                                  Text(
                                                    _selectedDivision == 'Gampaha North' ? 'TRK-001' : 'TRK-002',
                                                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                                                  ),
                                                  const SizedBox(width: 8),
                                                  Container(
                                                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                                    decoration: BoxDecoration(
                                                      color: const Color(0xFFD1FAE5),
                                                      borderRadius: BorderRadius.circular(8),
                                                    ),
                                                    child: Text(
                                                      t('live'),
                                                      style: const TextStyle(
                                                        color: Color(0xFF065F46),
                                                        fontSize: 10,
                                                        fontWeight: FontWeight.w800,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              Text(
                                                _selectedDivision == 'Gampaha North'
                                                    ? 'Kamal Perera • ${t('north_route')}'
                                                    : 'Nimal Silva • ${t('south_route')}',
                                                style: TextStyle(color: Colors.grey.shade600, fontSize: 12),
                                                overflow: TextOverflow.ellipsis,
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  IconButton(
                                    icon: Icon(
                                      _isPanelExpanded ? Icons.keyboard_arrow_down_rounded : Icons.keyboard_arrow_up_rounded,
                                      color: const Color(0xFF10b981),
                                      size: 28,
                                    ),
                                    onPressed: () => setState(() => _isPanelExpanded = !_isPanelExpanded),
                                  ),
                                ],
                              ),
                            ),

                            // Route metrics
                            Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 16),
                              child: Container(
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF8FAFC),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                                  children: [
                                    Expanded(
                                      child: _metricItem(
                                        t('next_pickup'),
                                        _selectedDivision == 'Gampaha North' ? 'Hospital Road' : 'Miriswatta',
                                        Icons.location_on_outlined,
                                      ),
                                    ),
                                    Expanded(
                                      child: _metricItem(
                                        t('speed'),
                                        _selectedDivision == 'Gampaha North' ? '18 km/h' : '24 km/h',
                                        Icons.speed_rounded,
                                      ),
                                    ),
                                    Expanded(
                                      child: _metricItem(
                                        t('progress'),
                                        _selectedDivision == 'Gampaha North' ? '9/18 ${t('bins')}' : '14/22 ${t('bins')}',
                                        Icons.check_circle_outline_rounded,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),

                            // Expandable list of stops
                            if (_isPanelExpanded) ...[
                              const Divider(height: 16),
                              ConstrainedBox(
                                constraints: const BoxConstraints(maxHeight: 140),
                                child: ListView.separated(
                                  shrinkWrap: true,
                                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                                  itemCount: _filteredPoints.length,
                                  separatorBuilder: (_, __) => const SizedBox(height: 6),
                                  itemBuilder: (context, index) {
                                    final pt = _filteredPoints[index];
                                    return Row(
                                      children: [
                                        Icon(
                                          pt.status == 'Collected'
                                              ? Icons.check_circle
                                              : pt.status == 'In Progress'
                                                  ? Icons.radio_button_checked
                                                  : Icons.radio_button_unchecked,
                                          size: 16,
                                          color: pt.status == 'Collected'
                                              ? const Color(0xFF10b981)
                                              : pt.status == 'In Progress'
                                                  ? const Color(0xFFF59E0B)
                                                  : Colors.grey,
                                        ),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(
                                            pt.name,
                                            style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ),
                                        Text(
                                          pt.time,
                                          style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                                        ),
                                      ],
                                    );
                                  },
                                ),
                              ),
                            ],
                            const SizedBox(height: 10),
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

  Widget _metricItem(String label, String value, IconData icon) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 16, color: const Color(0xFF10b981)),
        const SizedBox(width: 4),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                label,
                style: TextStyle(fontSize: 10, color: Colors.grey.shade600),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              Text(
                value,
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _filterChip(String divisionKey, String label, {Color color = const Color(0xFF12263F)}) {
    final isSelected = _selectedDivision == divisionKey;
    return GestureDetector(
      onTap: () {
        setState(() {
          _selectedDivision = divisionKey;
          _selectedPoint = null;
        });
      },
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: isSelected ? color : Colors.white,
          borderRadius: BorderRadius.circular(20),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.08),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Text(
          label,
          style: TextStyle(
            color: isSelected ? Colors.white : const Color(0xFF12263F),
            fontWeight: FontWeight.w700,
            fontSize: 12,
          ),
        ),
      ),
    );
  }

  Widget _buildTile(int z, int x, int y) {
    final url = 'https://tile.openstreetmap.org/$z/$x/$y.png';
    return Image.network(
      url,
      headers: const {'User-Agent': 'EcoMate-SWMS/1.0'},
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) {
        return Container(
          color: const Color(0xFFE2E8F0),
          alignment: Alignment.center,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.map_outlined, color: Colors.grey.shade400, size: 32),
              const SizedBox(height: 4),
              Text(
                'OpenStreetMap',
                style: TextStyle(fontSize: 9, color: Colors.grey.shade500),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildBinMarker(CollectionPoint pt) {
    final isCollected = pt.status == 'Collected';
    final isInProgress = pt.status == 'In Progress';

    final Color badgeColor = isCollected
        ? const Color(0xFF10b981)
        : isInProgress
            ? const Color(0xFFF59E0B)
            : const Color(0xFF64748B);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 32,
          height: 32,
          decoration: BoxDecoration(
            color: badgeColor,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 2.5),
            boxShadow: [
              BoxShadow(
                color: badgeColor.withOpacity(0.4),
                blurRadius: 8,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Icon(
            isCollected
                ? Icons.check
                : isInProgress
                    ? Icons.hourglass_top_rounded
                    : Icons.delete_outline_rounded,
            color: Colors.white,
            size: 16,
          ),
        ),
        Container(
          width: 2,
          height: 6,
          color: badgeColor,
        ),
      ],
    );
  }

  Widget _buildTruckMarker(String truckId, Color truckColor) {
    return AnimatedBuilder(
      animation: _pulseAnimation,
      builder: (context, child) {
        return Stack(
          alignment: Alignment.center,
          children: [
            // Radar pulse ring
            Container(
              width: 40 + (_pulseAnimation.value * 24),
              height: 40 + (_pulseAnimation.value * 24),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: truckColor.withOpacity((1.0 - _pulseAnimation.value) * 0.4),
              ),
            ),
            // Truck icon pin
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: truckColor,
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 2.5),
                boxShadow: [
                  BoxShadow(
                    color: truckColor.withOpacity(0.45),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: const Icon(Icons.local_shipping_rounded, color: Colors.white, size: 20),
            ),
          ],
        );
      },
    );
  }
}

// ─── Geo Route Path Painter drawing true street lines over OSM ───
class _GeoRoutePathPainter extends CustomPainter {
  final Offset Function(double lat, double lng) toScreen;
  final String selectedDivision;

  _GeoRoutePathPainter({
    required this.toScreen,
    required this.selectedDivision,
  });

  @override
  void paint(Canvas canvas, Size size) {
    // Route 1: Gampaha South (Truck TRK-002)
    // Town Center -> Bandarawatta -> Miriswatta -> Yakkala
    if (selectedDivision == 'All' || selectedDivision == 'Gampaha South') {
      final p1 = toScreen(7.0917, 79.9997); // Gampaha Town Center
      final p2 = toScreen(7.0850, 79.9910); // Bandarawatta
      final p3 = toScreen(7.0810, 80.0150); // Miriswatta
      final p4 = toScreen(7.0890, 80.0350); // Yakkala

      final southPath = Path()
        ..moveTo(p1.dx, p1.dy)
        ..quadraticBezierTo((p1.dx + p2.dx) / 2 + 5, (p1.dy + p2.dy) / 2 - 5, p2.dx, p2.dy)
        ..cubicTo((p2.dx + p3.dx) / 2 - 10, (p2.dy + p3.dy) / 2 + 10, p3.dx - 15, p3.dy - 5, p3.dx, p3.dy)
        ..quadraticBezierTo((p3.dx + p4.dx) / 2 + 5, (p3.dy + p4.dy) / 2 - 10, p4.dx, p4.dy);

      // Glow shadow
      canvas.drawPath(
        southPath,
        Paint()
          ..color = const Color(0xFF10b981).withOpacity(0.35)
          ..strokeWidth = 10
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );

      // Main line
      canvas.drawPath(
        southPath,
        Paint()
          ..color = const Color(0xFF10b981)
          ..strokeWidth = 4.5
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }

    // Route 2: Gampaha North (Truck TRK-001)
    // Town Center -> Hospital -> Asgiriya -> Oruthota
    if (selectedDivision == 'All' || selectedDivision == 'Gampaha North') {
      final p1 = toScreen(7.0917, 79.9997); // Gampaha Town Center
      final p2 = toScreen(7.0980, 80.0070); // Hospital
      final p3 = toScreen(7.1080, 80.0020); // Asgiriya
      final p4 = toScreen(7.1150, 80.0140); // Oruthota

      final northPath = Path()
        ..moveTo(p1.dx, p1.dy)
        ..quadraticBezierTo((p1.dx + p2.dx) / 2 + 8, (p1.dy + p2.dy) / 2 - 8, p2.dx, p2.dy)
        ..cubicTo((p2.dx + p3.dx) / 2 - 8, (p2.dy + p3.dy) / 2 - 12, p3.dx + 5, p3.dy + 8, p3.dx, p3.dy)
        ..quadraticBezierTo((p3.dx + p4.dx) / 2 + 6, (p3.dy + p4.dy) / 2 - 8, p4.dx, p4.dy);

      // Glow shadow
      canvas.drawPath(
        northPath,
        Paint()
          ..color = const Color(0xFF2563EB).withOpacity(0.35)
          ..strokeWidth = 10
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );

      // Main line
      canvas.drawPath(
        northPath,
        Paint()
          ..color = const Color(0xFF2563EB)
          ..strokeWidth = 4.5
          ..style = PaintingStyle.stroke
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _GeoRoutePathPainter oldDelegate) => true;
}
