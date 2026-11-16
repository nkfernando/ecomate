import 'package:flutter/foundation.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

/// Manages live GPS broadcast status for collection trucks across the app.
/// Trucks are ONLY shown on citizen and admin live maps when their collector
/// has turned ON their GPS in the Collector Portal.
class LiveGpsService {
  // Map of truckId -> isGpsActive
  static final ValueNotifier<Map<String, bool>> activeTrucksGps = ValueNotifier<Map<String, bool>>({
    'TRK-001': false,
    'TRK-002': false,
    'TRK-003': false,
    'TRK-004': false,
  });

  /// Check whether a specific truck is currently broadcasting GPS
  static bool isGpsActive(String truckId) {
    return activeTrucksGps.value[truckId] ?? false;
  }

  /// Check if at least one truck is actively transmitting GPS
  static bool get anyGpsActive {
    return activeTrucksGps.value.values.any((active) => active == true);
  }

  /// Turn GPS ON or OFF for a truck
  static void setGpsActive(String truckId, bool active) {
    final updated = Map<String, bool>.from(activeTrucksGps.value);
    updated[truckId] = active;
    activeTrucksGps.value = updated;

    // Resiliently attempt to sync with Supabase if online
    try {
      final client = Supabase.instance.client;
      client
          .from('trucks')
          .update({'gps_active': active})
          .eq('id', truckId)
          .then((_) {})
          .catchError((_) {});

      if (active) {
        client.from('notifications').insert({
          'title': 'Live GPS En Route: $truckId',
          'message': 'Collection truck $truckId has started shift and is now broadcasting live GPS on the map.',
          'type': 'truck',
          'is_read': false,
        }).then((_) {}).catchError((_) {});
      }
    } catch (_) {}
  }

  /// Toggle GPS status for a truck
  static void toggleGps(String truckId) {
    final current = isGpsActive(truckId);
    setGpsActive(truckId, !current);
  }
}
