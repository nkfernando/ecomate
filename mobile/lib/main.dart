import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'login_screen.dart';
import 'citizen_portal.dart';
import 'collector_portal.dart';

// Comprehensive in-app localization for EcoMate
class AppTranslations {
  static final Map<String, Map<String, String>> translations = {
    'en': {
      'app_title': 'EcoMate',
      'login_title': 'Welcome to EcoMate',
      'login_subtitle': 'Sign in to manage waste smartly',
      'email_id': 'Email or Assigned ID',
      'password': 'Password',
      'confirm_password': 'Confirm Password',
      'login_btn': 'Login',
      'citizen_portal': 'Citizen Portal',
      'collector_portal': 'Collector Portal',
      'forgot_password': 'Forgot Password?',
      'or': 'OR',
      'no_account_signup': "Don't have an account? Sign Up",
      'create_account': 'Create Account',
      'full_name': 'Full Name',
      'phone_number': 'Phone Number',
      'signup_btn': 'SIGN UP',
      // Dashboard
      'welcome_back': 'Welcome back,',
      'your_points': 'Your Points',
      'earned': 'earned',
      'small_steps_impact': 'Small\nSteps\nBig Impact',
      'active_report': 'Active Report',
      'resolved': 'resolved',
      'services': 'Services',
      'see_all': 'See all',
      'news_feed': 'Main News Feed',
      'collection_schedule': 'Collection\nSchedule',
      'live_routes': 'Live Routes',
      'quick_actions': 'Quick Actions',
      'request_report': 'Request & Report',
      'history_requests': 'History Of Request\n& Reports',
      'home': 'Home',
      'schedule': 'Schedule',
      'routes': 'Routes',
      'report': 'Report',
      'history': 'History',
      'notice': 'Notice',
      'more_details': 'More Details',
      // Profile
      'my_profile': 'My Profile',
      'email_address': 'Email Address',
      'save_changes': 'Save Changes',
      'log_out': 'Log Out',
      'profile_updated': 'Profile updated successfully',
      // Collector
      'shift_active': 'Shift Active',
      'shift_not_started': 'Shift Not Started',
      'start_shift_prompt': 'Start your shift to view tasks.',
      'scan_bin': 'Scan Bin',
      'navigate': 'Navigate',
      'completed': 'Completed',
      'pending': 'Pending',
      'assigned_routes': 'Assigned Routes & Dates',
      'no_assigned_routes': 'No collection routes assigned to you yet.',
      'start_work': 'Start Work',
      'end_work': 'End Work',
      'start_route': 'Start Route',
      'mark_completed': 'Mark Completed',
      'view_live_map': 'View on Live Map',
      'assigned_truck': 'Assigned Truck',
      'collector_badge': 'Collector Badge',
      'broadcasting_gps': 'Broadcasting live to Citizens & Municipal Council',
      // Map & GPS
      'gampaha_mc': 'Gampaha Municipal Council',
      'all_divisions': 'All Divisions',
      'south_route': 'Gampaha South',
      'north_route': 'Gampaha North',
      'next_pickup': 'Next Pickup',
      'speed': 'Speed',
      'progress': 'Progress',
      'bins': 'Bins',
      'live': 'LIVE',
      'gps_active': 'GPS Active • Broadcasting',
      'gps_offline': 'GPS Offline',
      'share_gps': 'Share Live GPS Location',
      'awaiting_gps': 'No collectors currently transmitting GPS',
      'awaiting_gps_desc': 'Trucks will appear on the live map automatically once collectors turn on their GPS.',
      'center_gampaha': 'Center Gampaha',
      'zoom_in': 'Zoom In',
      'zoom_out': 'Zoom Out',
      'truck': 'Truck',
      'driver': 'Driver',
      'test_gps': 'Test GPS',
      'collection_calendar': 'Collection Schedule',
      'calendar_subtitle': 'Municipal waste collection dates and truck schedules',
      'scheduled_trips': 'Scheduled Trips',
      'no_schedules_day': 'No collection scheduled for this date',
      'waste_type': 'Waste Type',
      'time_slot': 'Time Slot',
      'collector': 'Collector',
      'view_on_map': 'View Route on Map',
      'all_dates': 'All Dates',
      'today': 'Today',
      'pull_refresh': 'Pull down to refresh from database',
      'db_live_synced': 'Database Live Synced',
      // News Feed & Notifications
      'news_feed_title': 'News & Announcements',
      'news_feed_subtitle': 'Latest municipal updates, notices & community events',
      'no_news_available': 'No news articles available yet',
      'notifications': 'Notifications',
      'mark_all_read': 'Mark all as read',
      'mark_as_read': 'Mark as read',
      'no_notifications': 'No notifications yet',
      'unread': 'Unread',
      'all': 'All',
      'read': 'Read',
      'close': 'Close',
      'request_truck': 'Request Waste Truck',
      'report_problem': 'Report Waste Problem',
      'earned_points': 'Eco-Points Earned',
      'streak_bonus': 'Streak Bonus',
      'council_action': 'Council Action / Feedback',
      // Request & Report Screens
      'request_truck_tab': 'Request Truck',
      'report_problem_tab': 'Report Problem',
      'request_truck_header': 'Special Waste Truck Request',
      'request_truck_sub': 'Schedule a municipal waste truck for events, bulk items, or cleanups.',
      'report_problem_header': 'Report Waste Problem',
      'report_problem_sub': 'Report illegal dumping, overflowing bins or hazards to the Municipal Council.',
      'preferred_date': 'Preferred Pickup Date *',
      'waste_category': 'Waste Category',
      'request_title_label': 'Request / Event Title *',
      'request_title_hint': 'e.g. Community Cleanup, Wedding, Tree Trimming',
      'pickup_address_label': 'Pickup Location Address *',
      'pickup_address_hint': 'e.g. No 45, Temple Road, Gampaha',
      'contact_number_label': 'Contact Phone Number *',
      'special_notes_label': 'Special Instructions / Notes (Optional)',
      'special_notes_hint': 'Estimated volume, access instructions, gate pass...',
      'submit_request_btn': 'Submit Truck Request (+25 Pts)',
      'problem_category': 'Issue Category *',
      'summary_title_label': 'Summary Title *',
      'summary_title_hint': 'e.g. Overflowing bin near Railway Station',
      'problem_desc_label': 'Problem Description *',
      'problem_desc_hint': 'Describe the issue, odor, street blockage, severity...',
      'attach_photo_label': 'Attach Photo Evidence (Optional)',
      'select_photo_hint': 'Tap a photo or enter image URL below:',
      'image_url_hint': 'Or paste direct image URL (https://...)',
      'submit_report_btn': 'Submit Waste Report (+20 Pts)',
      'report_reward_banner': 'Earn +20 Eco-Points + Streak Bonus',
      'report_reward_sub': 'Every verified report helps keep Gampaha clean and advances your streak.',
      'request_reward_banner': 'Earn +25 Eco-Points + Streak Bonus',
      'request_reward_sub': 'Organize cleanups responsibly with municipal truck support.',
      'congratulations': 'Congratulations!',
      'streak_level': 'Streak Level',
      'day_streak': 'Day Streak',
      'view_history': 'View in History',
      'fill_required_fields': 'Please fill in all required fields',
      // History Screen
      'history_title': 'Requests & Reports History',
      'history_subtitle': 'Track status, municipal actions & feedback responses',
      'all_filter': 'All',
      'requests_filter': 'Requests',
      'reports_filter': 'Reports',
      'pending_status': 'Pending Review',
      'approved_status': 'Approved',
      'rejected_status': 'Rejected',
      'in_progress_status': 'In Progress',
      'resolved_status': 'Resolved',
      'council_feedback': 'Municipal Council Action / Feedback',
      'submitted_on': 'Submitted on',
      'pickup_date': 'Pickup Date',
      'no_submissions': 'No Submissions Found',
      'no_submissions_sub': 'Your special truck requests and reported waste problems will appear here with live municipal action status.',
      'new_submission_btn': 'Submit Request or Report',
      // Profile Screen
      'profile_title': 'My Profile',
      'profile_subtitle': 'Manage your citizen profile and track eco-rewards',
      'eco_points_title': 'Eco-Points Balance',
      'points_label': 'Points',
      'active_streak': 'Active Streak',
      'eco_rank': 'Eco Rank',
      'requests_made': 'Requests Made',
      'reports_filed': 'Reports Filed',
      'earned_badges': 'Earned Badges',
      'no_badges': 'No badges earned yet. Submit reports to earn badges!',
      'points_ledger': 'Points Activity Ledger',
      'no_points_activity': 'No points activity logged yet.',
      'personal_details': 'Personal Details',
      'full_name_label': 'Full Name',
      'email_label': 'Email Address',
      'phone_label': 'Phone Number',
      'save_profile_btn': 'Save Profile Changes',
      'saving': 'Saving...',
      'logout_btn': 'Log Out',
      // Categories & Types
      'Overflowing Bin': 'Overflowing Bin',
      'Illegal Dumping': 'Illegal Dumping',
      'Missed Collection': 'Missed Collection',
      'Hazardous Waste': 'Hazardous Waste',
      'Blocked Drain / Litter': 'Blocked Drain / Litter',
      'Damaged Public Bin': 'Damaged Public Bin',
      'Other Problem': 'Other Problem',
      'General / Event Waste': 'General / Event Waste',
      'Green & Garden Waste': 'Green & Garden Waste',
      'Bulky Furniture & Items': 'Bulky Furniture & Items',
      'Commercial / Special Waste': 'Commercial / Special Waste',
      'Construction Debris': 'Construction Debris',
    },
    'si': {
      'app_title': 'EcoMate',
      'login_title': 'EcoMate වෙත සාදරයෙන් පිළිගනිමු',
      'login_subtitle': 'කසළ කළමනාකරණය සඳහා පුරනය වන්න',
      'email_id': 'විද්‍යුත් තැපෑල හෝ හැඳුනුම්පත',
      'password': 'මුරපදය',
      'confirm_password': 'මුරපදය තහවුරු කරන්න',
      'login_btn': 'ඇතුල් වන්න',
      'citizen_portal': 'පුරවැසි පුවරුව',
      'collector_portal': 'එකතු කරන්නාගේ පුවරුව',
      'forgot_password': 'මුරපදය අමතකද?',
      'or': 'හෝ',
      'no_account_signup': 'ගිණුමක් නැද්ද? ලියාපදිංචි වන්න',
      'create_account': 'ගිණුමක් සාදන්න',
      'full_name': 'සම්පූර්ණ නම',
      'phone_number': 'දුරකථන අංකය',
      'signup_btn': 'ලියාපදිංචි වන්න',
      // Dashboard
      'welcome_back': 'නැවත සාදරයෙන් පිළිගනිමු,',
      'your_points': 'ඔබගේ ලකුණු',
      'earned': 'උපයා ඇත',
      'small_steps_impact': 'කුඩා\nපියවර\nවිශාල බලපෑමක්',
      'active_report': 'ක්‍රියාකාරී වාර්තා',
      'resolved': 'විසඳා ඇත',
      'services': 'සේවාවන්',
      'see_all': 'සියල්ල බලන්න',
      'news_feed': 'ප්‍රධාන පුවත්',
      'collection_schedule': 'එකතු කිරීමේ\nකාලසටහන',
      'live_routes': 'සජීවී මාර්ග',
      'quick_actions': 'ක්ෂණික ක්‍රියා',
      'request_report': 'ඉල්ලීම් සහ වාර්තා',
      'history_requests': 'ඉල්ලීම් සහ වාර්තා\nඉතිහාසය',
      'home': 'මුල් පිටුව',
      'schedule': 'කාලසටහන',
      'routes': 'මාර්ග',
      'report': 'වාර්තා',
      'history': 'ඉතිහාසය',
      'notice': 'දැනුම්දීම',
      'more_details': 'වැඩි විස්තර',
      // Profile
      'my_profile': 'මගේ පැතිකඩ',
      'email_address': 'විද්‍යුත් තැපැල් ලිපිනය',
      'save_changes': 'වෙනස්කම් සුරකින්න',
      'log_out': 'පිටවීම',
      'profile_updated': 'පැතිකඩ සාර්ථකව යාවත්කාලීන කරන ලදී',
      // Collector
      'shift_active': 'සේවා මුරය ක්‍රියාකාරීයි',
      'shift_not_started': 'සේවා මුරය ආරම්භ කර නැත',
      'start_shift_prompt': 'කාර්යයන් බැලීමට ඔබගේ සේවා මුරය ආරම්භ කරන්න.',
      'scan_bin': 'බඳුන ස්කෑන් කරන්න',
      'navigate': 'යන්න',
      'completed': 'සම්පූර්ණයි',
      'pending': 'පොරොත්තුවේ',
      'assigned_routes': 'පවරා ඇති මාර්ග සහ දින',
      'no_assigned_routes': 'ඔබ වෙත තවමත් කසළ එකතු කිරීමේ මාර්ග පවරා නොමැත.',
      'start_work': 'වැඩ අරඹන්න',
      'end_work': 'වැඩ අවසන් කරන්න',
      'start_route': 'මාර්ගය අරඹන්න',
      'mark_completed': 'සම්පූර්ණ ලෙස සටහන් කරන්න',
      'view_live_map': 'සජීවී සිතියමෙන් බලන්න',
      'assigned_truck': 'පවරා ඇති ට්‍රක් රථය',
      'collector_badge': 'සේවක අංකය',
      'broadcasting_gps': 'පුරවැසියන්ට සහ නගර සභාවට සජීවීව විකාශනය වේ',
      // Map & GPS
      'gampaha_mc': 'ගම්පහ මහ නගර සභාව',
      'all_divisions': 'සියලුම කොට්ඨාස',
      'south_route': 'ගම්පහ දකුණ',
      'north_route': 'ගම්පහ උතුර',
      'next_pickup': 'ඊළඟ එකතු කිරීම',
      'speed': 'වේගය',
      'progress': 'ප්‍රගතිය',
      'bins': 'බඳුන්',
      'live': 'සජීවී',
      'gps_active': 'GPS සක්‍රීයයි • විකාශනය වේ',
      'gps_offline': 'GPS අක්‍රියයි',
      'share_gps': 'සජීවී GPS ස්ථානය බෙදාගන්න',
      'awaiting_gps': 'දැනට කිසිදු රියදුරෙකු GPS විකාශනය නොකරයි',
      'awaiting_gps_desc': 'රියදුරන් තම GPS සක්‍රීය කළ වහාම ට්‍රක් රථ සජීවී සිතියමේ ස්වයංක්‍රීයව දිස්වනු ඇත.',
      'center_gampaha': 'ගම්පහ වෙත යොමු කරන්න',
      'zoom_in': 'විශාලනය',
      'zoom_out': 'කුඩා කිරීම',
      'truck': 'ට්‍රක් රථය',
      'driver': 'රියදුරු',
      'test_gps': 'GPS පරීක්ෂාව',
      'collection_calendar': 'එකතු කිරීමේ දිනදර්ශනය',
      'calendar_subtitle': 'නාගරික කසළ එකතු කිරීමේ දින සහ ට්‍රක් රථ කාලසටහන්',
      'scheduled_trips': 'නියමිත චාරිකා',
      'no_schedules_day': 'මෙම දිනය සඳහා එකතු කිරීම් සැලසුම් කර නොමැත',
      'waste_type': 'කසළ වර්ගය',
      'time_slot': 'වේලාව',
      'collector': 'එකතු කරන්නා',
      'view_on_map': 'සිතියමෙන් මාර්ගය බලන්න',
      'all_dates': 'සියලුම දින',
      'today': 'අද',
      'pull_refresh': 'දත්ත සමුදාය නැවුම් කිරීමට පහළට අදින්න',
      'db_live_synced': 'දත්ත සමුදාය සජීවීව සම්බන්ධයි',
      // News Feed & Notifications
      'news_feed_title': 'පුවත් සහ නිවේදන',
      'news_feed_subtitle': 'නවතම නාගරික තොරතුරු, නිවේදන සහ ප්‍රජා සිදුවීම්',
      'no_news_available': 'තවමත් පුවත් හෝ නිවේදන පළ කර නොමැත',
      'notifications': 'දැනුම්දීම්',
      'mark_all_read': 'සියල්ල කියවූ ලෙස සලකුණු කරන්න',
      'mark_as_read': 'කියවූ ලෙස සලකුණු කරන්න',
      'no_notifications': 'දැනුම්දීම් නොමැත',
      'unread': 'නොකියවූ',
      'all': 'සියල්ල',
      'read': 'කියවූ',
      'close': 'වසන්න',
      'request_truck': 'කසළ ලොරියක් ඉල්ලුම් කරන්න',
      'report_problem': 'කසළ ගැටලුවක් වාර්තා කරන්න',
      'earned_points': 'උපයාගත් ලකුණු',
      'streak_bonus': 'දිනපතා දිරි දීමනාව',
      'council_action': 'නාගරික සභා ක්‍රියාමාර්ගය',
      // Request & Report Screens
      'request_truck_tab': 'ට්‍රක් ඉල්ලුම',
      'report_problem_tab': 'ගැටලු වාර්තාව',
      'request_truck_header': 'විශේෂ කසළ ට්‍රක් රථ ඉල්ලීම',
      'request_truck_sub': 'විශේෂ උත්සව හෝ විශාල කසළ එකතු කිරීම සඳහා නාගරික ට්‍රක් රථයක් වෙන්කරවා ගන්න.',
      'report_problem_header': 'කසළ ගැටලුවක් වාර්තා කරන්න',
      'report_problem_sub': 'නීතිවිරෝධී කසළ බැහැර කිරීම් හෝ පිරී ඉතිරී ගිය බඳුන් නගර සභාවට දැනුම් දෙන්න.',
      'preferred_date': 'කැමති එකතු කිරීමේ දිනය *',
      'waste_category': 'කසළ කාණ්ඩය',
      'request_title_label': 'ඉල්ලීම හෝ උත්සවයේ මාතෘකාව *',
      'request_title_hint': 'උදා: ප්‍රජා පිරිසිදු කිරීම, උත්සවයක්, ගස් කැපීම',
      'pickup_address_label': 'එකතු කිරීමේ ස්ථානයේ ලිපිනය *',
      'pickup_address_hint': 'උදා: නො. 45, පන්සල පාර, ගම්පහ',
      'contact_number_label': 'සම්බන්ධ කරගත හැකි දුරකථන අංකය *',
      'special_notes_label': 'විශේෂ උපදෙස් / සටහන් (විකල්ප)',
      'special_notes_hint': 'කසළ ප්‍රමාණය, ඇතුල්වීමේ උපදෙස්...',
      'submit_request_btn': 'ට්‍රක් රථ ඉල්ලීම යොමු කරන්න (+ලකුණු 25)',
      'problem_category': 'ගැටලු කාණ්ඩය *',
      'summary_title_label': 'සාරාංශ මාතෘකාව *',
      'summary_title_hint': 'උදා: දුම්රිය ස්ථානය අසල පිරී ඉතිරී ගිය බඳුනක්',
      'problem_desc_label': 'ගැටලුව පිළිබඳ විස්තරය *',
      'problem_desc_hint': 'ගැටලුව, දුර්ගන්ධය, මාර්ග අවහිරතාව පිළිබඳව විස්තර කරන්න...',
      'attach_photo_label': 'ඡායාරූප සාක්ෂි එක් කරන්න (විකල්ප)',
      'select_photo_hint': 'පහතින් ඡායාරූපයක් තෝරන්න හෝ URL ඇතුළත් කරන්න:',
      'image_url_hint': 'හෝ ඡායාරූපයේ URL එකක් ඇතුළත් කරන්න (https://...)',
      'submit_report_btn': 'කසළ වාර්තාව යොමු කරන්න (+ලකුණු 20)',
      'report_reward_banner': '+ලකුණු 20ක් සහ දිනපතා දිරි දීමනාවක් උපයාගන්න',
      'report_reward_sub': 'සෑම සත්‍යාපිත වාර්තාවක්ම ගම්පහ නගරය පිරිසිදුව තබාගැනීමට දායක වේ.',
      'request_reward_banner': '+ලකුණු 25ක් සහ දිනපතා දිරි දීමනාවක් උපයාගන්න',
      'request_reward_sub': 'නාගරික ට්‍රක් රථ සහය ඇතිව ඔබේ ප්‍රදේශය පිරිසිදුව තබාගන්න.',
      'congratulations': 'සුබ පැතුම්!',
      'streak_level': 'දිනපතා දිරි මට්ටම',
      'day_streak': 'දින අඛණ්ඩතාව',
      'view_history': 'ඉතිහාසය බලන්න',
      'fill_required_fields': 'කරුණාකර සියලුම අවශ්‍ය තොරතුරු සම්පූර්ණ කරන්න',
      // History Screen
      'history_title': 'ඉල්ලීම් සහ වාර්තා ඉතිහාසය',
      'history_subtitle': 'තත්ත්වය, නාගරික ක්‍රියාමාර්ග සහ ප්‍රතිචාර විමසන්න',
      'all_filter': 'සියල්ල',
      'requests_filter': 'ඉල්ලීම්',
      'reports_filter': 'වාර්තා',
      'pending_status': 'සලකා බැලෙමින් පවතී',
      'approved_status': 'අනුමතයි',
      'rejected_status': 'ප්‍රතික්ෂේපිතයි',
      'in_progress_status': 'ක්‍රියාත්මක වෙමින් පවතී',
      'resolved_status': 'විසඳා ඇත',
      'council_feedback': 'මහ නගර සභා ක්‍රියාමාර්ගය සහ ප්‍රතිචාරය',
      'submitted_on': 'යොමු කළ දිනය',
      'pickup_date': 'එකතු කරන දිනය',
      'no_submissions': 'කිසිදු ඉල්ලීමක් හෝ වාර්තාවක් හමු නොවීය',
      'no_submissions_sub': 'ඔබගේ විශේෂ ට්‍රක් රථ ඉල්ලීම් සහ කසළ ගැටලු වාර්තා සජීවීව මෙහි දිස්වනු ඇත.',
      'new_submission_btn': 'නව ඉල්ලීමක් හෝ වාර්තාවක් යොමු කරන්න',
      // Profile Screen
      'profile_title': 'මගේ පැතිකඩ',
      'profile_subtitle': 'ඔබගේ තොරතුරු සහ පරිසර ත්‍යාග කළමනාකරණය කරන්න',
      'eco_points_title': 'පරිසර ලකුණු ශේෂය',
      'points_label': 'ලකුණු',
      'active_streak': 'සක්‍රීය දින අඛණ්ඩතාව',
      'eco_rank': 'පරිසර ශ්‍රේණිය',
      'requests_made': 'යොමුකළ ඉල්ලීම්',
      'reports_filed': 'වාර්තා කළ ගැටලු',
      'earned_badges': 'දිනාගත් පදක්කම්',
      'no_badges': 'තවමත් පදක්කම් දිනා නොමැත. පදක්කම් දිනාගැනීමට වාර්තා යොමු කරන්න!',
      'points_ledger': 'ලකුණු ලැබීම් සටහන',
      'no_points_activity': 'තවමත් ලකුණු සටහන් වී නොමැත.',
      'personal_details': 'පුද්ගලික තොරතුරු',
      'full_name_label': 'සම්පූර්ණ නම',
      'email_label': 'විද්‍යුත් තැපෑල',
      'phone_label': 'දුරකථන අංකය',
      'save_profile_btn': 'වෙනස්කම් සුරකින්න',
      'saving': 'සුරකිමින්...',
      'logout_btn': 'පිටවීම',
      // Categories & Types
      'Overflowing Bin': 'පිරී ඉතිරී ගිය බඳුනක්',
      'Illegal Dumping': 'නීතිවිරෝධී කසළ බැහැර කිරීම',
      'Missed Collection': 'මගහැරුණු එකතු කිරීමක්',
      'Hazardous Waste': 'අන්තරායකර කසළ',
      'Blocked Drain / Litter': 'අවහිර වූ කාණු / විසිරුණු කසළ',
      'Damaged Public Bin': 'හානි වූ පොදු බඳුනක්',
      'Other Problem': 'වෙනත් ගැටලුවක්',
      'General / Event Waste': 'සාමාන්‍ය / උත්සව කසළ',
      'Green & Garden Waste': 'ගෙවතු හා කොළ කසළ',
      'Bulky Furniture & Items': 'විශාල ගෘහ භාණ්ඩ හා ද්‍රව්‍ය',
      'Commercial / Special Waste': 'වාණිජ / විශේෂ කසළ',
      'Construction Debris': 'ගොඩනැගිලි සුන්බුන්',
    },
    'ta': {
      'app_title': 'EcoMate',
      'login_title': 'EcoMate க்கு நல்வரவு',
      'login_subtitle': 'கழிவுகளை புத்திசாலித்தனமாக நிர்வகிக்க உள்நுழைக',
      'email_id': 'மின்னஞ்சல் அல்லது ஐடி',
      'password': 'கடவுச்சொல்',
      'confirm_password': 'கடவுச்சொல்லை உறுதிப்படுத்தவும்',
      'login_btn': 'உள்நுழைக',
      'citizen_portal': 'குடிமக்கள் தளம்',
      'collector_portal': 'சேகரிப்பாளர் தளம்',
      'forgot_password': 'கடவுச்சொல்லை மறந்துவிட்டீர்களா?',
      'or': 'அல்லது',
      'no_account_signup': 'கணக்கு இல்லையா? பதிவு செய்யவும்',
      'create_account': 'கணக்கை உருவாக்கவும்',
      'full_name': 'முழு பெயர்',
      'phone_number': 'தொலைபேசி எண்',
      'signup_btn': 'பதிவு செய்யவும்',
      // Dashboard
      'welcome_back': 'மீண்டும் வருக,',
      'your_points': 'உங்கள் புள்ளிகள்',
      'earned': 'ஈட்டப்பட்டது',
      'small_steps_impact': 'சிறிய\nபடிகள்\nபெரிய தாக்கம்',
      'active_report': 'செயலில் உள்ள அறிக்கை',
      'resolved': 'தீர்க்கப்பட்டது',
      'services': 'சேவைகள்',
      'see_all': 'அனைத்தையும் காண்க',
      'news_feed': 'முக்கிய செய்திகள்',
      'collection_schedule': 'சேகரிப்பு\nஅட்டவணை',
      'live_routes': 'நேரலை வழிகள்',
      'quick_actions': 'விரைவு நடவடிக்கைகள்',
      'request_report': 'கோரிக்கை & அறிக்கை',
      'history_requests': 'கோரிக்கைகள் &\nஅறிக்கைகளின் வரலாறு',
      'home': 'முகப்பு',
      'schedule': 'அட்டவணை',
      'routes': 'வழிகள்',
      'report': 'அறிக்கை',
      'history': 'வரலாறு',
      'notice': 'அறிவிப்பு',
      'more_details': 'கூடுதல் விவரங்கள்',
      // Profile
      'my_profile': 'என் சுயவிவரம்',
      'email_address': 'மின்னஞ்சல் முகவரி',
      'save_changes': 'மாற்றங்களை சேமிக்கவும்',
      'log_out': 'வெளியேறு',
      'profile_updated': 'சுயவிவரம் வெற்றிகரமாக புதுப்பிக்கப்பட்டது',
      // Collector
      'shift_active': 'பணி செயலில் உள்ளது',
      'shift_not_started': 'பணி தொடங்கப்படவில்லை',
      'start_shift_prompt': 'பணிகளைக் காண உங்கள் பணியைத் தொடங்கவும்.',
      'scan_bin': 'தொட்டியை ஸ்கேன் செய்',
      'navigate': 'வழிசெலுத்து',
      'completed': 'முடிந்தது',
      'pending': 'நிலுவையில்',
      'assigned_routes': 'ஒதுக்கப்பட்ட வழிகள் & தேதிகள்',
      'no_assigned_routes': 'உங்களுக்கு இன்னும் சேகரிப்பு வழிகள் ஒதுக்கப்படவில்லை.',
      'start_work': 'வேலையைத் தொடங்குங்கள்',
      'end_work': 'வேலையை முடிக்கவும்',
      'start_route': 'வழியைத் தொடங்குங்கள்',
      'mark_completed': 'முடிந்ததாகக் குறிக்கவும்',
      'view_live_map': 'நேரலை வரைபடத்தில் காண்க',
      'assigned_truck': 'ஒதுக்கப்பட்ட லாரி',
      'collector_badge': 'சேகரிப்பாளர் பேட்ஜ்',
      'broadcasting_gps': 'குடிமக்கள் & நகர சபைக்கு நேரலையாக ஒளிபரப்பப்படுகிறது',
      // Map & GPS
      'gampaha_mc': 'கம்பஹா மாநகர சபை',
      'all_divisions': 'அனைத்து பிரிவுகளும்',
      'south_route': 'கம்பஹா தெற்கு',
      'north_route': 'கம்பஹா வடக்கு',
      'next_pickup': 'அடுத்த எடுப்பு',
      'speed': 'வேகம்',
      'progress': 'முன்னேற்றம்',
      'bins': 'தொட்டிகள்',
      'live': 'நேரலை',
      'gps_active': 'GPS செயலில் உள்ளது • ஒளிபரப்பப்படுகிறது',
      'gps_offline': 'GPS முடக்கப்பட்டது',
      'share_gps': 'நேரலை GPS இருப்பிடத்தைப் பகிரவும்',
      'awaiting_gps': 'தற்போது எந்த ஓட்டுநரும் GPS ஒளிபரப்பவில்லை',
      'awaiting_gps_desc': 'ஓட்டுநர்கள் தங்கள் GPS ஐ இயக்கியவுடன் லாரிகள் தானாகவே நேரலை வரைபடத்தில் தோன்றும்.',
      'center_gampaha': 'கம்பஹாவை மையப்படுத்து',
      'zoom_in': 'பெரிதாக்கு',
      'zoom_out': 'சிறிதாக்கு',
      'truck': 'லாரி',
      'driver': 'ஓட்டுநர்',
      'test_gps': 'GPS சோதனை',
      'collection_calendar': 'சேகரிப்பு காலண்டர்',
      'calendar_subtitle': 'நகராட்சி கழிவு சேகரிப்பு தேதிகள் மற்றும் லாரி அட்டவணைகள்',
      'scheduled_trips': 'திட்டமிடப்பட்ட பயணங்கள்',
      'no_schedules_day': 'இந்த தேதியில் சேகரிப்பு எதுவும் திட்டமிடப்படவில்லை',
      'waste_type': 'கழிவு வகை',
      'time_slot': 'நேர இடைவெளி',
      'collector': 'சேகரிப்பாளர்',
      'view_on_map': 'வரைபடத்தில் வழியைக் காண்க',
      'all_dates': 'அனைத்து தேதிகளும்',
      'today': 'இன்று',
      'pull_refresh': 'தரவுத்தளத்தைப் புதுப்பிக்க கீழே இழுக்கவும்',
      'db_live_synced': 'தரவுத்தளம் நேரலையில் இணைக்கப்பட்டது',
      // News Feed & Notifications
      'news_feed_title': 'செய்திகள் & அறிவிப்புகள்',
      'news_feed_subtitle': 'சமீபத்திய நகராட்சி புதுப்பிப்புகள் & அறிவிப்புகள்',
      'no_news_available': 'செய்திகள் எதுவும் கிடைக்கவில்லை',
      'notifications': 'அறிவிப்புகள்',
      'mark_all_read': 'அனைத்தையும் படித்ததாகக் குறிக்கவும்',
      'mark_as_read': 'படித்ததாகக் குறிக்கவும்',
      'no_notifications': 'அறிவிப்புகள் எதுவும் இல்லை',
      'unread': 'படிக்காதவை',
      'all': 'அனைத்தும்',
      'read': 'படித்தவை',
      'close': 'மூடு',
      'request_truck': 'குப்பை லொறி கோரிக்கை',
      'report_problem': 'குப்பை சிக்கலைப் புகாரளிக்கவும்',
      'earned_points': 'ஈகோ புள்ளிகள்',
      'streak_bonus': 'தொடர்ச்சி போனஸ்',
      'council_action': 'நகர சபை நடவடிக்கை',
      // Request & Report Screens
      'request_truck_tab': 'லொறி கோரிக்கை',
      'report_problem_tab': 'சிக்கல் அறிக்கை',
      'request_truck_header': 'சிறப்பு கழிவு லொறி கோரிக்கை',
      'request_truck_sub': 'நிகழ்வுகள் அல்லது மொத்த கழிவுகளுக்கு நகராட்சி லொறியை பதிவு செய்யவும்.',
      'report_problem_header': 'கழிவு சிக்கலைப் புகாரளிக்கவும்',
      'report_problem_sub': 'சட்டவிரோத குப்பைகள் அல்லது நிரம்பிய தொட்டிகள் பற்றி நகர சபைக்கு தெரிவிக்கவும்.',
      'preferred_date': 'விருப்பமான எடுப்பு தேதி *',
      'waste_category': 'கழிவு வகை',
      'request_title_label': 'கோரிக்கை அல்லது நிகழ்வு தலைப்பு *',
      'request_title_hint': 'எ.கா: சமூக தூய்மை, திருமணம், மரக் கழிவுகள்',
      'pickup_address_label': 'எடுக்கும் இடத்தின் முகவரி *',
      'pickup_address_hint': 'எ.கா: எண் 45, கோவில் வீதி, கம்பஹா',
      'contact_number_label': 'தொடர்பு தொலைபேசி எண் *',
      'special_notes_label': 'சிறப்பு வழிமுறைகள் / குறிப்புகள் (விருப்பத்தேர்வு)',
      'special_notes_hint': 'மதிப்பிடப்பட்ட அளவு, அணுகல் வழிமுறைகள்...',
      'submit_request_btn': 'லொறி கோரிக்கையைச் சமர்ப்பிக்கவும் (+25 புள்ளிகள்)',
      'problem_category': 'சிக்கல் வகை *',
      'summary_title_label': 'சுருக்க தலைப்பு *',
      'summary_title_hint': 'எ.கா: ரயில் நிலையம் அருகில் நிரம்பிய தொட்டி',
      'problem_desc_label': 'சிக்கல் விளக்கம் *',
      'problem_desc_hint': 'சிக்கல், துர்நாற்றம், சாலை அடைப்பு பற்றி விவரிக்கவும்...',
      'attach_photo_label': 'புகைப்பட ஆதாரத்தை இணைக்கவும் (விருப்பத்தேர்வு)',
      'select_photo_hint': 'புகைப்படத்தைத் தேர்ந்தெடுக்கவும் அல்லது URL ஐ உள்ளிடவும்:',
      'image_url_hint': 'அல்லது நேரடி பட URL ஐ ஒட்டவும் (https://...)',
      'submit_report_btn': 'கழிவு புகாரைச் சமர்ப்பிக்கவும் (+20 புள்ளிகள்)',
      'report_reward_banner': '+20 ஈகோ புள்ளிகள் + தொடர்ச்சி போனஸ் பெறுங்கள்',
      'report_reward_sub': 'ஒவ்வொரு புகாரும் கம்பஹாவை தூய்மையாக வைத்திருக்க உதவுகிறது.',
      'request_reward_banner': '+25 ஈகோ புள்ளிகள் + தொடர்ச்சி போனஸ் பெறுங்கள்',
      'request_reward_sub': 'நகராட்சி ஆதரவுடன் பொறுப்புடன் தூய்மைப்படுத்துங்கள்.',
      'congratulations': 'வாழ்த்துகள்!',
      'streak_level': 'தொடர்ச்சி நிலை',
      'day_streak': 'நாள் தொடர்ச்சி',
      'view_history': 'வரலாற்றைக் காண்க',
      'fill_required_fields': 'தேவையான அனைத்து புலங்களையும் நிரப்பவும்',
      // History Screen
      'history_title': 'கோரிக்கைகள் & புகார்கள் வரலாறு',
      'history_subtitle': 'நிலை, நகராட்சி நடவடிக்கைகள் & பதில்களைக் கண்காணிக்கவும்',
      'all_filter': 'அனைத்தும்',
      'requests_filter': 'கோரிக்கைகள்',
      'reports_filter': 'அறிக்கைகள்',
      'pending_status': 'பரிசீலனையில்',
      'approved_status': 'அங்கீகரிக்கப்பட்டது',
      'rejected_status': 'நிராகரிக்கப்பட்டது',
      'in_progress_status': 'செயல்பாட்டில்',
      'resolved_status': 'தீர்க்கப்பட்டது',
      'council_feedback': 'மாநகர சபை நடவடிக்கை மற்றும் கருத்து',
      'submitted_on': 'சமர்ப்பிக்கப்பட்ட தேதி',
      'pickup_date': 'எடுக்கும் தேதி',
      'no_submissions': 'சமர்ப்பிப்புகள் எதுவும் இல்லை',
      'no_submissions_sub': 'உங்கள் சிறப்பு லொறி கோரிக்கைகள் மற்றும் புகார்கள் இங்கே தோன்றும்.',
      'new_submission_btn': 'புதிய கோரிக்கை அல்லது புகாரைச் சமர்ப்பிக்கவும்',
      // Profile Screen
      'profile_title': 'என் சுயவிவரம்',
      'profile_subtitle': 'சுயவிவரம் மற்றும் சுற்றுச்சூழல் பரிசுகளை நிர்வகிக்கவும்',
      'eco_points_title': 'சுற்றுச்சூழல் புள்ளிகள் இருப்பு',
      'points_label': 'புள்ளிகள்',
      'active_streak': 'செயலில் உள்ள தொடர்ச்சி',
      'eco_rank': 'சுற்றுச்சூழல் நிலை',
      'requests_made': 'செய்யப்பட்ட கோரிக்கைகள்',
      'reports_filed': 'பதிவு செய்யப்பட்ட புகார்கள்',
      'earned_badges': 'பெற்ற பேட்ஜ்கள்',
      'no_badges': 'பேட்ஜ்கள் எதுவும் பெறப்படவில்லை. பெற புகார்களைச் சமர்ப்பிக்கவும்!',
      'points_ledger': 'புள்ளிகள் செயல்பாட்டுப் பதிவு',
      'no_points_activity': 'புள்ளிகள் செயல்பாடு எதுவும் பதிவு செய்யப்படவில்லை.',
      'personal_details': 'தனிப்பட்ட விவரங்கள்',
      'full_name_label': 'முழு பெயர்',
      'email_label': 'மின்னஞ்சல் முகவரி',
      'phone_label': 'தொலைபேசி எண்',
      'save_profile_btn': 'மாற்றங்களைச் சேமிக்கவும்',
      'saving': 'சேமிக்கிறது...',
      'logout_btn': 'வெளியேறு',
      // Categories & Types
      'Overflowing Bin': 'நிரம்பி வழியும் தொட்டி',
      'Illegal Dumping': 'சட்டவிரோத குப்பை கொட்டுதல்',
      'Missed Collection': 'விடுபட்ட சேகரிப்பு',
      'Hazardous Waste': 'அபாயகரமான கழிவுகள்',
      'Blocked Drain / Litter': 'அடைக்கப்பட்ட வடிகால் / குப்பை',
      'Damaged Public Bin': 'சேதமடைந்த பொது தொட்டி',
      'Other Problem': 'பிற சிக்கல்',
      'General / Event Waste': 'பொது / நிகழ்வு கழிவுகள்',
      'Green & Garden Waste': 'தோட்டக் கழிவுகள்',
      'Bulky Furniture & Items': 'பெரிய தளபாடங்கள் & பொருட்கள்',
      'Commercial / Special Waste': 'வணிக / சிறப்பு கழிவுகள்',
      'Construction Debris': 'கட்டுமானக் கழிவுகள்',
    }
  };
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Supabase
  await Supabase.initialize(
    url: 'https://bwevnfjmsoaospvlrcfg.supabase.co',
    anonKey: 'sb_publishable_HX-MxX94PE3LYbOg4UvvXQ_8wQ4Oo_H',
  );

  runApp(const MyApp());
}

class MyApp extends StatefulWidget {
  const MyApp({super.key});

  static _MyAppState of(BuildContext context) => 
      context.findAncestorStateOfType<_MyAppState>()!;

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> {
  String _locale = 'en';

  void setLocale(String newLocale) {
    setState(() {
      _locale = newLocale;
    });
  }

  String translate(String key) {
    return AppTranslations.translations[_locale]?[key] ?? 
           AppTranslations.translations['en']?[key] ?? 
           key;
  }
  
  String get currentLocale => _locale;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      key: ValueKey(_locale),
      title: 'EcoMate',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF10b981), // Greenish primary color
          primary: const Color(0xFF10b981),
          secondary: const Color(0xFF0f172a),
          background: const Color(0xFFf8fafc),
          surface: Colors.white,
        ),
        useMaterial3: true,
        fontFamily: 'Inter',
        elevatedButtonTheme: ElevatedButtonThemeData(
          style: ElevatedButton.styleFrom(
            backgroundColor: const Color(0xFF10b981),
            foregroundColor: Colors.white,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(30),
            ),
            padding: const EdgeInsets.symmetric(vertical: 16),
          ),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: const Color(0xFFE8F5E9),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(30),
            borderSide: BorderSide.none,
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(30),
            borderSide: BorderSide.none,
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(30),
            borderSide: BorderSide.none,
          ),
        )
      ),
      home: const AuthGate(),
      routes: {
        '/login': (_) => const LoginScreen(),
      },
    );
  }
}

class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  Widget? _destination;

  @override
  void initState() {
    super.initState();
    final session = Supabase.instance.client.auth.currentSession;
    if (session == null) {
      _destination = const LoginScreen();
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _checkAuth(session);
      });
    }
  }

  Future<void> _checkAuth(Session session) async {
    try {
      final email = session.user.email;
      dynamic userData;
      if (email != null && email.isNotEmpty) {
        userData = await Supabase.instance.client
            .from('users')
            .select('role')
            .eq('email', email)
            .maybeSingle();
      }

      if (userData == null) {
        userData = await Supabase.instance.client
            .from('users')
            .select('role')
            .eq('auth_id', session.user.id)
            .maybeSingle();
      }

      if (mounted) {
        setState(() {
          if (userData != null && userData['role'] == 'Collector') {
            _destination = const CollectorPortal();
          } else {
            _destination = const CitizenPortal();
          }
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _destination = const LoginScreen();
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_destination != null) {
      return _destination!;
    }
    return const Scaffold(
      body: Center(
        child: CircularProgressIndicator(color: Color(0xFF10b981)),
      ),
    );
  }
}
