/* ============================================================================
   Hotel Classic — Bilingual Language Mode (English / Hindi)
   Lossless DOM + attribute translation with MutationObserver for dynamic UI,
   plus explicit locale helpers and pattern rules.
   Firestore values & internal status codes always stay in English.
   ============================================================================ */

const I18n = (function () {
  const STORAGE_KEY = 'hotel_lang';
  const SUPPORTED = ['en', 'hi'];

  // Exact English -> Hindi dictionary (keys matched trimmed)
  const HI = {
    // --- Document & Branding ---
    'Hotel Classic — Rajgir | Front Desk & Guest Portal': 'होटल क्लासिक — राजगीर | रिसेप्शन और अतिथि पोर्टल',
    'Hotel Classic': 'होटल क्लासिक',
    'Rajgir, Bihar': 'राजगीर, बिहार',
    'Rajgir · Front Desk': 'राजगीर · रिसेप्शन',
    'Rajgir · Guest Portal': 'राजगीर · अतिथि पोर्टल',
    'Hotel Classic, Rajgir — front desk & guest register.': 'होटल क्लासिक, राजगीर — रिसेप्शन और अतिथि रजिस्टर।',
    'Dharamshala Road, near Bus Stand, Nalanda 803116. Sign in with your staff account to manage rooms and arrivals, or use your room ID and the 6-digit code given at check-in.':
      'धर्मशाला रोड, बस स्टैंड के पास, नालंदा 803116। कमरे और आगमन प्रबंधित करने के लिए अपने स्टाफ खाते से साइन इन करें, या चेक-इन पर दिए गए रूम आईडी और 6-अंकीय कोड का उपयोग करें।',
    'First Floor': 'पहली मंजिल',
    'Second Floor': 'दूसरी मंजिल',
    'Third Floor': 'तीसरी मंजिल',
    'Language': 'भाषा',
    'Choose your preferred language': 'अपनी पसंदीदा भाषा चुनें',
    'Switch everything on screen between English and Hindi.': 'स्क्रीन पर सब कुछ अंग्रेज़ी और हिंदी के बीच बदलें।',

    // --- Login Screen ---
    'Sign in': 'साइन इन करें',
    'Sign In': 'साइन इन करें',
    'Sign out': 'साइन आउट',
    'Staff: use your admin account. Guests: use your room ID (e.g. room101) and the 6-digit code from the front desk.':
      'स्टाफ: अपना एडमिन खाता उपयोग करें। अतिथि: अपनी रूम आईडी (जैसे room101) और रिसेप्शन से मिला 6-अंकीय कोड उपयोग करें।',
    'Room ID or Admin ID': 'रूम आईडी या एडमिन आईडी',
    'Password or room code': 'पासवर्ड या रूम कोड',
    'Show password': 'पासवर्ड दिखाएं',
    'Hide password': 'पासवर्ड छिपाएं',
    'e.g. room301 or admin': 'जैसे room301 या admin',
    'Staff password, or 6-digit room code': 'स्टाफ पासवर्ड, या 6-अंकीय रूम कोड',
    'Room codes change with every booking and stop working automatically at check-out. Sessions are device-bound.':
      'रूम कोड हर बुकिंग के साथ बदलते हैं और चेक-आउट पर स्वतः बंद हो जाते हैं। सत्र डिवाइस से जुड़े होते हैं।',
    'Signing in...': 'साइन इन हो रहा है...',
    'Invalid username or password.': 'गलत उपयोगकर्ता नाम या पासवर्ड।',
    'Your session expired. Please sign in again.': 'आपका सत्र समाप्त हो गया है। कृपया फिर से साइन इन करें।',
    'Your stay has ended. Thank you for staying with us!': 'आपका प्रवास समाप्त हो गया है। हमारे साथ ठहरने के लिए धन्यवाद!',
    'This device session was revoked. Please sign in again.': 'यह डिवाइस सत्र रद्द कर दिया गया था। कृपया फिर से साइन इन करें।',
    'This device session was revoked.': 'यह डिवाइस सत्र रद्द कर दिया गया था।',
    'No active booking for this room right now.': 'इस कमरे के लिए अभी कोई सक्रिय बुकिंग नहीं है।',
    'Invalid room code for the current stay.': 'वर्तमान प्रवास के लिए गलत रूम कोड।',

    // --- Navigation & Topbar ---
    'Operations': 'संचालन',
    'Security': 'सुरक्षा',
    'Your Stay': 'आपका प्रवास',
    'Front Desk': 'रिसेप्शन',
    'Guest Portal': 'अतिथि पोर्टल',
    'Dashboard': 'डैशबोर्ड',
    'Bookings': 'बुकिंग',
    'Calendar': 'कैलेंडर',
    'Room Calendar': 'कमरा कैलेंडर',
    'Requests': 'अनुरोध',
    'Devices': 'डिवाइस',
    'Activity Log': 'गतिविधि लॉग',
    'Settings': 'सेटिंग्स',
    'My Room': 'मेरा कमरा',
    'My Requests': 'मेरे अनुरोध',
    'Administrator': 'एडमिनिस्ट्रेटर',
    'Creator': 'क्रिएटर',
    'Staff account': 'स्टाफ खाता',
    'Creator account': 'क्रिएटर खाता',
    'In-room session': 'कमरे का सत्र',
    'Open menu': 'मेनू खोलें',
    'Primary navigation': 'मुख्य नेविगेशन',
    'Close': 'बंद करें',
    'Cancel': 'रद्द करें',
    'Confirm': 'पुष्टि करें',
    'Save': 'सहेजें',
    'Refresh': 'रिफ्रेश करें',
    'Edit': 'संपादित करें',
    'Delete': 'हटाएं',
    'Copy': 'कॉपी करें',
    'WhatsApp': 'व्हाट्सएप',
    'Close preview': 'पूर्वावलोकन बंद करें',
    'Print / Save PDF': 'प्रिंट / PDF सहेजें',

    // --- Dashboard ---
    'Live room rack, arrivals, revenue snapshot, and recent bookings.': 'लाइव कमरों की स्थिति, आगमन, राजस्व सारांश और हाल की बुकिंग।',
    'Daily Register': 'दैनिक रजिस्टर',
    'New Booking / Check-in': 'नई बुकिंग / चेक-इन',
    'New Booking': 'नई बुकिंग',
    '+ New Booking': '+ नई बुकिंग',
    'Key metrics': 'मुख्य आंकड़े',
    'Total Guests': 'कुल अतिथि',
    'Registered profiles': 'पंजीकृत प्रोफ़ाइल',
    '1 registered profile': '1 पंजीकृत प्रोफ़ाइल',
    'Loading guests…': 'अतिथि लोड हो रहे हैं…',
    'Active Bookings': 'सक्रिय बुकिंग',
    'Confirmed or in-house': 'कन्फर्म या ठहरे हुए',
    'Loading bookings…': 'बुकिंग लोड हो रही है…',
    'Available Rooms': 'उपलब्ध कमरे',
    'Ready for check-in': 'चेक-इन के लिए तैयार',
    'Occupied Rooms': 'व्यस्त कमरे',
    'Currently occupied': 'वर्तमान में व्यस्त',
    'Room Rack': 'कमरा रैक',
    'Click any room to view the active stay or update status.': 'सक्रिय प्रवास देखने या स्थिति बदलने के लिए किसी भी कमरे पर क्लिक करें।',
    'Room status legend': 'कमरा स्थिति संकेत',
    'Available': 'उपलब्ध',
    'Occupied': 'व्यस्त',
    'Cleaning': 'सफाई',
    'Maintenance': 'मरम्मत',
    'available': 'उपलब्ध',
    'occupied': 'व्यस्त',
    'cleaning': 'सफाई',
    'maintenance': 'मरम्मत',
    'Rooms': 'कमरे',
    'Loading rooms…': 'कमरे लोड हो रहे हैं…',
    'No rooms configured.': 'कोई कमरा कॉन्फ़िगर नहीं है।',
    'Operations & Revenue': 'संचालन और राजस्व',
    'Live rollup for today and the current month.': 'आज और इस महीने का लाइव सारांश।',
    'Occupancy Today': 'आज की ऑक्यूपेंसी',
    'Active Guests Now': 'अभी ठहरे अतिथि',
    'Check-ins Today': 'आज के चेक-इन',
    'Scheduled arrivals today': 'आज निर्धारित आगमन',
    'Check-outs Today': 'आज के चेक-आउट',
    'Booking Value (This Month)': 'बुकिंग मूल्य (इस महीने)',
    'Advances Collected': 'प्राप्त अग्रिम',
    "From this month's bookings": 'इस महीने की बुकिंग से',
    'Outstanding Balance': 'बकाया राशि',
    'Still to collect this month': 'इस महीने लेना बाकी',
    'Pending Requests': 'लंबित अनुरोध',
    'Waiting for staff action': 'स्टाफ की कार्रवाई की प्रतीक्षा',
    'Open Complaints': 'खुली शिकायतें',
    'Pending or acknowledged': 'लंबित या स्वीकृत',
    'Completed This Month': 'इस महीने पूर्ण',
    'Requests & complaints closed': 'पूर्ण किए गए अनुरोध और शिकायतें',
    'No check-ins scheduled today': 'आज कोई चेक-इन निर्धारित नहीं है',
    'No check-outs completed today': 'आज कोई चेक-आउट पूरा नहीं हुआ',
    'Checked out': 'चेक-आउट हो गया',
    'Unknown': 'अज्ञात',
    'Front Desk Log': 'रिसेप्शन लॉग',
    'Pin shift handoff notes, wake-up calls, or maintenance reminders for staff.':
      'स्टाफ के लिए शिफ्ट हैंडऑफ़ नोट्स, वेक-अप कॉल या मरम्मत अनुस्मारक पिन करें।',
    'e.g. Room 204 requested wake-up call at 5:30 AM': 'जैसे कमरा 204 ने सुबह 5:30 बजे वेक-अप कॉल मांगी है',
    'Room reference': 'कमरा संदर्भ',
    'General': 'सामान्य',
    'Pin': 'पिन करें',
    'Unpin': 'अनपिन करें',
    'Add Note': 'नोट जोड़ें',
    'Recent Bookings': 'हाल की बुकिंग',
    'Ref': 'संदर्भ',
    'Guest': 'अतिथि',
    'Guest(s)': 'अतिथि',
    'Room': 'कमरा',
    'Check-in': 'चेक-इन',
    'Check-out': 'चेक-आउट',
    'Status': 'स्थिति',
    'Source': 'स्रोत',
    'Total': 'कुल',
    'Balance': 'बकाया',
    'Actions': 'कार्रवाई',
    'Paid': 'भुगतान पूर्ण',
    'Open': 'खुला',
    'No bookings yet.': 'अभी कोई बुकिंग नहीं है।',
    'No bookings match your search.': 'आपकी खोज से कोई बुकिंग मेल नहीं खाती।',
    'No shift notes yet. Add handoff reminders above.': 'अभी कोई शिफ्ट नोट नहीं है। ऊपर नोट जोड़ें।',

    // --- Bookings & Guests ---
    'Guests and room bookings in one place — add walk-ins, online bookings and guest records.':
      'अतिथि और कमरा बुकिंग एक ही जगह — वॉक-इन, ऑनलाइन बुकिंग और अतिथि रिकॉर्ड जोड़ें।',
    'Bookings and guest directory': 'बुकिंग और अतिथि निर्देशिका',
    'Guest Directory': 'अतिथि निर्देशिका',
    'Guests': 'अतिथि',
    'All': 'सभी',
    'Upcoming': 'आगामी',
    'Checked-In': 'चेक-इन',
    'Checked-Out': 'चेक-आउट',
    'Confirmed': 'कन्फर्म',
    'Cancelled': 'रद्द',
    'Search by guest name, room number or reference...': 'अतिथि नाम, कमरा नंबर या संदर्भ से खोजें...',
    'Search by name, phone, or ID serial number...': 'नाम, फ़ोन या आईडी सीरियल नंबर से खोजें...',
    'Export CSV': 'CSV निर्यात करें',
    '+ Add Guest': '+ अतिथि जोड़ें',
    'Add Guest': 'अतिथि जोड़ें',
    'Edit Guest': 'अतिथि संपादित करें',
    'Name': 'नाम',
    'Phone': 'फ़ोन',
    'Serial No': 'सीरियल नंबर',
    'No guests found.': 'कोई अतिथि नहीं मिला।',
    'No guests yet.': 'अभी कोई अतिथि नहीं है।',
    'Walk-in': 'वॉक-इन',
    'Counter': 'काउंटर',
    'Online': 'ऑनलाइन',
    'Walk-in at counter': 'काउंटर पर वॉक-इन',
    'Checked in at the counter (offline booking)': 'काउंटर पर चेक-इन (ऑफ़लाइन बुकिंग)',
    'Checked in offline at the front desk': 'रिसेप्शन पर ऑफ़लाइन चेक-इन',
    'Online booking': 'ऑनलाइन बुकिंग',
    'Guest booked online before arriving': 'आने से पहले ऑनलाइन बुकिंग की गई',
    'Pre-booked online before arriving': 'आने से पहले ऑनलाइन बुक किया गया',

    // --- Calendar ---
    '14-day room timeline. Click a booking to edit, or click an empty cell to add one.':
      '14-दिन की कमरा समय-रेखा। संपादित करने के लिए बुकिंग पर क्लिक करें, या नई जोड़ने के लिए खाली सेल पर क्लिक करें।',
    '← Prev': '← पिछला',
    'Prev': 'पिछला',
    'Today': 'आज',
    'Next →': 'अगला →',
    'Next': 'अगला',
    'Booked': 'बुक',

    // --- Devices ---
    'Every signed-in device across all accounts. Revoke any session to sign it out immediately; old signed-out sessions can be cleared.':
      'सभी खातों में लॉग-इन किए गए हर डिवाइस की सूची। तुरंत साइन आउट करने के लिए कोई भी सत्र रद्द करें; पुराने सत्र हटाए जा सकते हैं।',
    'Clear inactive': 'निष्क्रिय साफ करें',
    'Delete signed-out / revoked session records older than 24 hours': '24 घंटे से पुराने साइन-आउट / रद्द सत्र रिकॉर्ड हटाएं',
    'Active': 'सक्रिय',
    'Revoke': 'रद्द करें',
    'This device': 'यह डिवाइस',
    'Signed out': 'साइन आउट',
    'Revoked': 'रद्द किया गया',
    'No device sessions found.': 'कोई डिवाइस सत्र नहीं मिला।',
    'No active device sessions.': 'कोई सक्रिय डिवाइस सत्र नहीं है।',

    // --- Activity Log ---
    'Track who added, edited, deleted, checked out, or sent requests across the hotel.':
      'देखें कि होटल में किसने रिकॉर्ड जोड़े, संपादित किए, हटाए, चेक-आउट किया या अनुरोध भेजे।',
    'Search by user, room, or action...': 'उपयोगकर्ता, कमरा या कार्रवाई से खोजें...',
    'Filter activity by category': 'श्रेणी के अनुसार गतिविधि फ़िल्टर करें',
    'Filter activity by date': 'तारीख के अनुसार गतिविधि फ़िल्टर करें',
    'All types': 'सभी प्रकार',
    'Bookings & Rooms': 'बुकिंग और कमरे',
    'Logins & Security': 'लॉगिन और सुरक्षा',
    'All dates': 'सभी तिथियां',
    'Last 7 days': 'पिछले 7 दिन',
    'Last 30 days': 'पिछले 30 दिन',
    'Time': 'समय',
    'Who': 'किसने',
    'Action': 'कार्रवाई',
    'Details': 'विवरण',
    'No activity recorded yet.': 'अभी कोई गतिविधि दर्ज नहीं हुई है।',
    'No activity matches your filters.': 'आपके फ़िल्टर से कोई गतिविधि मेल नहीं खाती।',

    // --- Settings ---
    'Encryption key backup for multi-device staff access, CSV exports, and authentication status.':
      'कई डिवाइस पर स्टाफ एक्सेस के लिए एन्क्रिप्शन कुंजी बैकअप, CSV निर्यात और प्रमाणीकरण स्थिति।',
    'Encryption Key Backup': 'एन्क्रिप्शन कुंजी बैकअप',
    'Guest phone numbers, emails, ID serial numbers, notes, Aadhaar photos, and signatures are AES-GCM encrypted with a key stored in this browser. Copy it once and import it on your other staff device(s) so records decrypt seamlessly everywhere.':
      'अतिथि फ़ोन नंबर, ईमेल, आईडी सीरियल नंबर, नोट्स, आधार फ़ोटो और हस्ताक्षर इस ब्राउज़र में संग्रहीत कुंजी से AES-GCM एन्क्रिप्ट किए जाते हैं। इसे एक बार कॉपी करें और अन्य स्टाफ डिवाइस पर आयात करें।',
    'Export current device key': 'वर्तमान डिवाइस कुंजी निर्यात करें',
    'Reveal & Copy': 'दिखाएं और कॉपी करें',
    'Click Reveal & Copy to show your backup key': 'अपनी बैकअप कुंजी देखने के लिए "दिखाएं और कॉपी करें" पर क्लिक करें',
    'Import backup key from another device': 'दूसरे डिवाइस से बैकअप कुंजी आयात करें',
    'Paste the base64 backup key (or raw JWK JSON) here...': 'यहाँ base64 बैकअप कुंजी (या raw JWK JSON) पेस्ट करें...',
    'Import Key & Reload Guests': 'कुंजी आयात करें और अतिथि पुनः लोड करें',
    'Authentication Mode': 'प्रमाणीकरण मोड',
    'Current sign-in backend configured in': 'वर्तमान साइन-इन बैकएंड कॉन्फ़िगरेशन:',
    'Data Exports': 'डेटा निर्यात',
    'Download spreadsheet-safe CSV snapshots (formula-injection protected).': 'स्प्रेडशीट-सुरक्षित CSV स्नैपशॉट डाउनलोड करें।',
    'Export Guests CSV': 'अतिथि CSV निर्यात करें',
    'Export Bookings CSV': 'बुकिंग CSV निर्यात करें',

    // --- Requests (Admin & Guest) ---
    'Service requests, complaints, and check-outs from rooms. Completed complaints move to Archive and their photos are removed to save storage.':
      'कमरों से सेवा अनुरोध, शिकायतें और चेक-आउट। पूर्ण शिकायतें आर्काइव में चली जाती हैं और स्टोरेज बचाने के लिए उनकी फ़ोटो हटा दी जाती हैं।',
    'Pending': 'लंबित',
    'Done': 'पूर्ण',
    'Archive': 'आर्काइव',
    'pending': 'लंबित',
    'confirmed': 'कन्फर्म',
    'done': 'पूर्ण',
    'No requests here right now.': 'अभी यहाँ कोई अनुरोध नहीं है।',
    'No requests yet.': 'अभी कोई अनुरोध नहीं है।',
    'Confirm Request': 'अनुरोध की पुष्टि करें',
    'Note / ETA for the guest (optional)': 'अतिथि के लिए नोट / समय (वैकल्पिक)',
    '10 min': '10 मिनट',
    '20 min': '20 मिनट',
    'On the way': 'रास्ते में',
    'e.g. Coming in 10 min': 'जैसे 10 मिनट में आ रहे हैं',
    'Coming in 10 min': '10 मिनट में आ रहे हैं',
    'Coming in 20 min': '20 मिनट में आ रहे हैं',
    'Mark Done': 'पूर्ण चिह्नित करें',
    'Approve': 'स्वीकृत करें',
    'Decline': 'अस्वीकार करें',
    'Delete permanently': 'स्थायी रूप से हटाएं',
    'Fresh Towel': 'ताज़ा तौलिया',
    'Drinking Water': 'पीने का पानी',
    'Cup of Tea (Chai)': 'एक कप चाय',
    'Housekeeping': 'हाउसकीपिंग',
    'Room service': 'रूम सर्विस',
    'In-room dining': 'इन-रूम डाइनिंग',
    'Complaint': 'शिकायत',
    'Check-out Request': 'चेक-आउट अनुरोध',
    'Late Check-out': 'देर से चेक-आउट',
    'Extend Stay': 'प्रवास बढ़ाएं',
    'Switch Room': 'कमरा बदलें',
    'Update Details': 'विवरण अपडेट करें',
    'Late Check-out Request': 'देर से चेक-आउट अनुरोध',
    'Extend Stay Request': 'प्रवास बढ़ाने का अनुरोध',
    'Room Switch Request': 'कमरा बदलने का अनुरोध',
    'Update Details Request': 'विवरण अपडेट करने का अनुरोध',

    // --- Guest Home ---
    'Welcome,': 'स्वागत है,',
    'Your stay summary, folio, and in-room requests.': 'आपके प्रवास का सारांश, बिल और कमरा अनुरोध।',
    'Stay overview': 'प्रवास अवलोकन',
    'Room Type': 'कमरे का प्रकार',
    'Room Details': 'कमरे का विवरण',
    'Bill Summary': 'बिल सारांश',
    'Quick Service Requests': 'त्वरित सेवा अनुरोध',
    'Tap an item and the front desk will send it to your room.': 'किसी आइटम पर टैप करें और रिसेप्शन उसे आपके कमरे में भेज देगा।',
    'Report a Problem': 'समस्या दर्ज करें',
    'Something broken, leaking, or not working? File a report with an optional photo for our team.':
      'कुछ टूटा है, लीक हो रहा है या काम नहीं कर रहा? हमारी टीम के लिए वैकल्पिक फ़ोटो के साथ रिपोर्ट दर्ज करें।',
    'File a Complaint': 'शिकायत दर्ज करें',
    'Extend Stay or Late Check-out': 'प्रवास बढ़ाएं या देर से चेक-आउट',
    'Need extra time, another night, or a different room? Send a request and the front desk will confirm availability.':
      'अतिरिक्त समय, एक और रात या अलग कमरा चाहिए? अनुरोध भेजें और रिसेप्शन उपलब्धता की पुष्टि करेगा।',
    'Ready to leave? Send your preferred check-out time and optional feedback to close your stay.':
      'जाने के लिए तैयार हैं? अपना पसंदीदा चेक-आउट समय और वैकल्पिक सुझाव भेजें।',
    'Request Check-out': 'चेक-आउट का अनुरोध करें',
    'My Details': 'मेरा विवरण',
    'Details recorded for this stay. Visible only to you and the front desk, and cleared from this portal upon check-out.':
      'इस प्रवास के लिए दर्ज विवरण। केवल आपको और रिसेप्शन को दिखाई देगा, और चेक-आउट पर इस पोर्टल से हटा दिया जाएगा।',
    'Track your service requests, complaints, and check-out status in real time.':
      'अपने सेवा अनुरोध, शिकायतें और चेक-आउट स्थिति रीयल-टाइम में देखें।',
    'Bed Type': 'बिस्तर का प्रकार',
    'Double': 'डबल',
    'Single': 'सिंगल',
    'AC': 'एसी (AC)',
    'Non-AC': 'नॉन-एसी (Non-AC)',
    'Nights': 'रातें',
    'Rate / Night': 'दर / रात',
    'Price / Night (₹)': 'दर / रात (₹)',
    'Extra Bed': 'अतिरिक्त बिस्तर',
    'Extra bed?': 'अतिरिक्त बिस्तर?',
    'Total Price (₹)': 'कुल राशि (₹)',
    'Advance Paid (₹)': 'अग्रिम भुगतान (₹)',
    'Advance Paid': 'अग्रिम भुगतान',
    'Balance Due': 'बकाया राशि',
    'Balance to Pay': 'देय बकाया राशि',
    'Full Name': 'पूरा नाम',
    'Email': 'ईमेल',
    'Notes': 'नोट्स',
    'No details recorded.': 'कोई विवरण दर्ज नहीं है।',
    'Booking Ref': 'बुकिंग संदर्भ',
    'Floor': 'मंजिल',

    // --- Guest & Booking Modals ---
    'Guest full name': 'अतिथि का पूरा नाम',
    'Phone number': 'फ़ोन नंबर',
    'Optional': 'वैकल्पिक',
    'e.g. 1, 2, 3': 'जैसे 1, 2, 3',
    'Where is this guest coming from?': 'यह अतिथि कहाँ से आ रहा है?',
    'Guest source': 'अतिथि स्रोत',
    'Aadhaar Photo — Front': 'आधार फ़ोटो — आगे',
    'Aadhaar Photo — Back': 'आधार फ़ोटो — पीछे',
    'Upload front': 'आगे का भाग अपलोड करें',
    'Upload back': 'पीछे का भाग अपलोड करें',
    'Signature Photo': 'हस्ताक्षर फ़ोटो',
    'Upload signature photo': 'हस्ताक्षर फ़ोटो अपलोड करें',
    'Any additional notes...': 'कोई अतिरिक्त नोट्स...',
    'Save Guest': 'अतिथि सहेजें',
    'Guest Details': 'अतिथि विवरण',
    'Show ID': 'आईडी दिखाएं',
    'Booking source & guests': 'बुकिंग स्रोत और अतिथि',
    'How is this booking coming in?': 'यह बुकिंग कैसे आ रही है?',
    'Booking source': 'बुकिंग स्रोत',
    'Adults': 'वयस्क',
    'Children': 'बच्चे',
    'e.g. 2': 'जैसे 2',
    'e.g. 0': 'जैसे 0',
    'Booking status': 'बुकिंग स्थिति',
    'Guest details': 'अतिथि विवरण',
    'Fill each guest\'s individual info. Returning guest? Type their phone to pull up the saved profile.':
      'प्रत्येक अतिथि की जानकारी भरें। पुराने अतिथि? सहेजी गई प्रोफ़ाइल लाने के लिए उनका फ़ोन नंबर टाइप करें।',
    'Room & stay': 'कमरा और प्रवास',
    '(only rooms free for these dates)': '(केवल इन तिथियों के लिए खाली कमरे)',
    'Select Room': 'कमरा चुनें',
    'Enter tonight\'s rate': 'आज रात की दर दर्ज करें',
    'No extra bed': 'कोई अतिरिक्त बिस्तर नहीं',
    'Yes, extra bed needed': 'हाँ, अतिरिक्त बिस्तर चाहिए',
    'How many': 'कितने',
    '₹ per bed / night': '₹ प्रति बिस्तर / रात',
    'Guest portal login': 'अतिथि पोर्टल लॉगिन',
    'Give this code to the guest at check-in. It only works during this stay.':
      'चेक-इन पर यह कोड अतिथि को दें। यह केवल इसी प्रवास के दौरान काम करेगा।',
    'Login': 'लॉगिन',
    'Code': 'कोड',
    'Not set': 'सेट नहीं',
    'New code': 'नया कोड',
    'Auto': 'ऑटो',
    'Auto-calculated': 'स्वतः गणना',
    'Booking notes (optional)': 'बुकिंग नोट्स (वैकल्पिक)',
    'Arrival time, special requests, ID details...': 'आगमन समय, विशेष अनुरोध, आईडी विवरण...',
    'Check In & Save Booking': 'चेक-इन करें और बुकिंग सहेजें',
    'Save Booking': 'बुकिंग सहेजें',
    'Update Booking': 'बुकिंग अपडेट करें',
    'Edit Booking': 'बुकिंग संपादित करें',

    // --- Room Status Modal ---
    'Edit room type': 'कमरा प्रकार संपादित करें',
    'Type': 'प्रकार',
    'Save Details': 'विवरण सहेजें',
    'Swap Room': 'कमरा बदलें',
    'Change Status': 'स्थिति बदलें',
    'New check-out date': 'नई चेक-आउट तिथि',
    'Updated total price (₹)': 'अपडेट की गई कुल कीमत (₹)',
    'Move guest to room': 'अतिथि को कमरे में भेजें',
    'Select available room': 'उपलब्ध कमरा चुनें',
    'Set previous room status to': 'पिछले कमरे की स्थिति रखें',

    // --- Complaint Modal ---
    'What is the problem about?': 'समस्या किस बारे में है?',
    'Electrical / Lights': 'बिजली / लाइट',
    'Plumbing / Water': 'नल / पानी',
    'AC / Fan / Cooling': 'एसी / पंखा / कूलिंग',
    'Cleanliness': 'सफाई',
    'Broken / Damaged': 'टूटा / क्षतिग्रस्त',
    'Other': 'अन्य',
    'Add details (optional)': 'विवरण जोड़ें (वैकल्पिक)',
    'Add details (required)': 'विवरण जोड़ें (आवश्यक)',
    'e.g. The bathroom tap is leaking since morning': 'जैसे बाथरूम का नल सुबह से लीक हो रहा है',
    'Add a photo (optional)': 'फ़ोटो जोड़ें (वैकल्पिक)',
    'Tap to attach a photo': 'फ़ोटो जोड़ने के लिए टैप करें',
    'Remove photo': 'फ़ोटो हटाएं',
    'Submit Complaint': 'शिकायत दर्ज करें',

    // --- Checkout & Stay Request Modals ---
    'Preferred check-out time': 'पसंदीदा चेक-आउट समय',
    'How was your stay? (optional)': 'आपका प्रवास कैसा रहा? (वैकल्पिक)',
    'Rate your stay': 'अपने प्रवास को रेट करें',
    'Glad you enjoyed your stay!': 'खुशी हुई कि आपको आपका प्रवास पसंद आया!',
    'Leave a review on Google': 'Google पर समीक्षा दें',
    'Note or feedback for the front desk (optional)': 'रिसेप्शन के लिए नोट या सुझाव (वैकल्पिक)',
    'e.g. Please help with luggage, or share feedback': 'जैसे कृपया सामान में मदद करें, या कोई सुझाव लिखें',
    'Request Late Check-out': 'देर से चेक-आउट का अनुरोध करें',
    'Request Stay Extension': 'प्रवास बढ़ाने का अनुरोध करें',
    'Request Room Switch': 'कमरा बदलने का अनुरोध करें',
    'Request Detail Update': 'विवरण अपडेट का अनुरोध करें',
    'Requested new check-out date': 'अनुरोधित नई चेक-आउट तिथि',
    'Preferred available room': 'पसंदीदा उपलब्ध कमरा',
    'The front desk will confirm and move your booking.': 'रिसेप्शन पुष्टि करेगा और आपकी बुकिंग बदल देगा।',
    'What would you like to update?': 'आप क्या अपडेट करना चाहते हैं?',
    'Phone Number': 'फ़ोन नंबर',
    'Email Address': 'ईमेल पता',
    'ID / Serial Number': 'आईडी / सीरियल नंबर',
    'Other (explain in note below)': 'अन्य (नीचे नोट में लिखें)',
    'Correct / new value': 'सही / नया मान',
    'Enter the updated detail': 'अपडेट किया गया विवरण दर्ज करें',
    'Note for the front desk (optional)': 'रिसेप्शन के लिए नोट (वैकल्पिक)',
    'e.g. Our train leaves in the evening': 'जैसे हमारी ट्रेन शाम को है',
    'Send Request': 'अनुरोध भेजें',
    'Date': 'तारीख',

    // --- Common Toast & Dialog Messages ---
    'Please fill all required fields.': 'कृपया सभी आवश्यक फ़ील्ड भरें।',
    'Guest saved successfully!': 'अतिथि सफलतापूर्वक सहेजा गया!',
    'Guest deleted.': 'अतिथि हटा दिया गया।',
    'Booking saved!': 'बुकिंग सहेजी गई!',
    'Booking updated!': 'बुकिंग अपडेट की गई!',
    'Booking deleted.': 'बुकिंग हटा दी गई।',
    'Room status updated.': 'कमरे की स्थिति अपडेट हो गई।',
    'Room details updated.': 'कमरे का विवरण अपडेट हो गया।',
    'Request sent to the front desk!': 'अनुरोध रिसेप्शन को भेज दिया गया!',
    'Request confirmed.': 'अनुरोध की पुष्टि हो गई।',
    'Request marked done.': 'अनुरोध पूर्ण चिह्नित हो गया।',
    'Request cancelled.': 'अनुरोध रद्द कर दिया गया।',
    'Request deleted.': 'अनुरोध हटा दिया गया।',
    'Complaint submitted!': 'शिकायत दर्ज कर दी गई!',
    'Note added.': 'नोट जोड़ा गया।',
    'Note deleted.': 'नोट हटाया गया।',
    'Login code copied!': 'लॉगिन कोड कॉपी हो गया!',
    'Backup key copied to clipboard!': 'बैकअप कुंजी क्लिपबोर्ड पर कॉपी हो गई!',
    'No available rooms for these dates.': 'इन तिथियों के लिए कोई खाली कमरा उपलब्ध नहीं है।',
    'New code generated!': 'नया कोड जनरेट किया गया!',
    'Check-out completed.': 'चेक-आउट पूरा हुआ।',
    'Stay extended!': 'प्रवास बढ़ाया गया!',
    'Room swapped!': 'कमरा बदला गया!',
    'Failed to save.': 'सहेजने में विफल।',
    'Are you sure you want to delete this guest?': 'क्या आप वाकई इस अतिथि को हटाना चाहते हैं?',
    'Are you sure you want to delete this booking?': 'क्या आप वाकई इस बुकिंग को हटाना चाहते हैं?',
    'Are you sure you want to delete this note?': 'क्या आप वाकई इस नोट को हटाना चाहते हैं?',
    'Are you sure you want to cancel this request?': 'क्या आप वाकई इस अनुरोध को रद्द करना चाहते हैं?',
    'Are you sure?': 'क्या आप निश्चित हैं?',
    'Language changed to Hindi.': 'भाषा हिंदी में बदल गई।',
    'Language changed to English.': 'Language changed to English.',
    'Daily Guest Register': 'दैनिक अतिथि रजिस्टर',
    'Police Verification / Guest ID': 'पुलिस सत्यापन / अतिथि आईडी',
    'Registered Guest': 'पंजीकृत अतिथि',
    'Not provided': 'प्रदान नहीं किया गया',
    'None': 'कोई नहीं',
    'Yes': 'हाँ',
    'No': 'नहीं',
    'Loading...': 'लोड हो रहा है...',
    'No data': 'कोई डेटा नहीं',
    'All rooms free': 'सभी कमरे खाली',
    'Front desk · admin': 'रिसेप्शन · एडमिन',
    'Creator · full admin': 'क्रिएटर · पूर्ण एडमिन',
    'Unknown account': 'अज्ञात खाता',
    'Reference': 'संदर्भ',
    'Guests': 'अतिथि',
    'Check-in / Check-out': 'चेक-इन / चेक-आउट',
    'Payment': 'भुगतान',
    'Signature': 'हस्ताक्षर',
    'Address / Notes': 'पता / नोट्स',
    'Total Bookings': 'कुल बुकिंग',
    'Total Revenue': 'कुल राजस्व',
    'Guest Portal · My Room': 'अतिथि पोर्टल · मेरा कमरा',
    'Close this device session?': 'क्या इस डिवाइस सत्र को बंद करें?',
    'Delete old inactive device sessions?': 'क्या पुराने निष्क्रिय डिवाइस सत्र हटाएं?',
    'Room check-out': 'कमरा चेक-आउट',
    'Check-in today': 'आज का चेक-इन',
    'Check-out today': 'आज का चेक-आउट',
    'Send WhatsApp thank-you & Google review link': 'WhatsApp धन्यवाद और Google समीक्षा लिंक भेजें',
    'Room checked out': 'कमरा चेक-आउट हो गया',
    'Send WhatsApp': 'WhatsApp भेजें',
    'Extend': 'बढ़ाएं',
    'Extend stay': 'प्रवास बढ़ाएं',
    'Check Out': 'चेक-आउट',
    'Overdue': 'समय पार',
    'Overdue check-out:': 'समय पार चेक-आउट:',
    'Remind': 'रिमाइंड',
    'Send WhatsApp check-out reminder': 'WhatsApp चेक-आउट रिमाइंडर भेजें',
    'Send WhatsApp booking confirmation & location': 'WhatsApp बुकिंग कन्फर्मेशन और लोकेशन भेजें',
    'Book Again': 'फिर से बुक करें',
    'Stay History': 'प्रवास इतिहास',
    'Total Stays': 'कुल प्रवास',
    'Total Spent': 'कुल खर्च',
    'No past bookings recorded for this guest yet.': 'इस अतिथि के लिए अभी कोई पिछली बुकिंग दर्ज नहीं है।',
    'Occupancy & Revenue Trends': 'ऑक्यूपेंसी और राजस्व रुझान',
    '14-day occupancy, 6-month revenue, and booking mix.': '14-दिन की ऑक्यूपेंसी, 6-महीने का राजस्व और बुकिंग मिश्रण।',
    '14-Day Occupancy': '14-दिन की ऑक्यूपेंसी',
    '6-Month Revenue': '6-महीने का राजस्व',
    'Booking Mix': 'बुकिंग मिश्रण',
    'AC Rooms': 'एसी कमरे',
    'Non-AC Rooms': 'नॉन-एसी कमरे',
    'Hotel Info & Wi-Fi': 'होटल जानकारी और Wi-Fi',
    'Quick info for your stay at Hotel Classic, Rajgir.': 'होटल क्लासिक, राजगीर में आपके प्रवास के लिए त्वरित जानकारी।',
    'Reception Phone': 'रिसेप्शन फ़ोन',
    'Free Wi-Fi': 'मुफ़्त Wi-Fi',
    'Available — ask front desk': 'उपलब्ध — रिसेप्शन से पूछें',
    'Website': 'वेबसाइट',
    'Address': 'पता',
    'Map': 'मैप',
    'Phone number copied!': 'फ़ोन नंबर कॉपी हो गया!',
    'Copied!': 'कॉपी हो गया!'
  };

  // Regex patterns for dynamic phrases
  const PATTERNS = [
    [/^Room\s+(\d+)\s*·\s*guest portal$/i, (_, n) => `कमरा ${n} · अतिथि पोर्टल`],
    [/^Room\s+(\d+)\s*·\s*Click to book$/i, (_, n) => `कमरा ${n} · बुक करने के लिए क्लिक करें`],
    [/^Room\s+(\d+)$/i, (_, n) => `कमरा ${n}`],
    [/^Rm\s+(\d+)$/i, (_, n) => `कमरा ${n}`],
    [/^Floor\s+(\d+)$/i, (_, n) => `मंजिल ${n}`],
    [/^(\d+)\s+of\s+(\d+)\s+rooms?\s+occupied$/i, (_, a, b) => `${b} में से ${a} कमरे व्यस्त`],
    [/^(\d+)\s+active\s+stays?$/i, (_, n) => `${n} सक्रिय प्रवास`],
    [/^(\d+)\s+due\s+to\s+check\s+out\s+today$/i, (_, n) => `${n} का आज चेक-आउट बाकी है`],
    [/^(\d+)\s+bookings?\s+with\s+check-in\s+this\s+month$/i, (_, n) => `इस महीने चेक-इन वाली ${n} बुकिंग`],
    [/^(\d+)\s+nights?$/i, (_, n) => `${n} रातें`],
    [/^(\d+)\s+adults?$/i, (_, n) => `${n} वयस्क`],
    [/^(\d+)\s+child(?:ren)?$/i, (_, n) => `${n} बच्चे`],
    [/^(\d+)\s+guests?$/i, (_, n) => `${n} मेहमान`],
    [/^(\d+)\s+rooms?\s+available$/i, (_, n) => `${n} कमरे उपलब्ध`],
    [/^(\d+)\s+rooms?\s+free$/i, (_, n) => `${n} कमरे खाली`],
    [/^(\d+)\s+active\s+sessions?$/i, (_, n) => `${n} सक्रिय सत्र`],
    [/^(\d+)\s+total\s+sessions?$/i, (_, n) => `कुल ${n} सत्र`],
    [/^(\d+)\s+registered\s+profiles?$/i, (_, n) => `${n} पंजीकृत प्रोफ़ाइल`],
    [/^Guest\s+#?(\d+)$/i, (_, n) => `अतिथि #${n}`],
    [/^Adult\s+#?(\d+)$/i, (_, n) => `वयस्क #${n}`],
    [/^Child\s+#?(\d+)$/i, (_, n) => `बच्चा #${n}`],
    [/^Coming in\s+(\d+)\s+min$/i, (_, n) => `${n} मिनट में आ रहे हैं`],
    [/^Standard check-out time is\s+(.+)$/i, (_, t) => `मानक चेक-आउट समय ${t} है`],
    [/^(\d+)%\s+occupied$/i, (_, p) => `${p}% व्यस्त`],
    [/^(\d+)\s+pending$/i, (_, n) => `${n} लंबित`],
    [/^AC\s*·\s*Dbl$/i, () => 'एसी · डबल'],
    [/^AC\s*·\s*Sgl$/i, () => 'एसी · सिंगल'],
    [/^Non-AC\s*·\s*Dbl$/i, () => 'नॉन-एसी · डबल'],
    [/^Non-AC\s*·\s*Sgl$/i, () => 'नॉन-एसी · सिंगल'],
    [/^AC\s*·\s*Double$/i, () => 'एसी · डबल'],
    [/^AC\s*·\s*Single$/i, () => 'एसी · सिंगल'],
    [/^Non-AC\s*·\s*Double$/i, () => 'नॉन-एसी · डबल'],
    [/^Non-AC\s*·\s*Single$/i, () => 'नॉन-एसी · सिंगल'],
    [/^Request sent:\s*(.+)$/i, (_, r) => `अनुरोध भेजा गया: ${translateCore(r)}`],
    [/^Check-out room\s+(\d+)\?$/i, (_, n) => `क्या कमरा ${n} का चेक-आउट करें?`]
  ];

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'NOSCRIPT', 'SVG']);
  let currentLang = 'en';
  let observer = null;
  let isApplying = false;
  let pendingTimer = null;

  function loadInitialLang() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && SUPPORTED.includes(saved)) return saved;
    } catch (e) { /* storage unavailable */ }
    return 'en';
  }

  function translateCore(raw) {
    if (raw === null || raw === undefined) return raw;
    const str = String(raw);
    const trimmed = str.trim();
    if (!trimmed) return str;

    // Exact match
    if (Object.prototype.hasOwnProperty.call(HI, trimmed)) {
      const lead = str.slice(0, str.indexOf(trimmed));
      const trail = str.slice(str.indexOf(trimmed) + trimmed.length);
      return lead + HI[trimmed] + trail;
    }

    // Regex patterns
    for (let i = 0; i < PATTERNS.length; i++) {
      const [re, fn] = PATTERNS[i];
      if (re.test(trimmed)) {
        const lead = str.slice(0, str.indexOf(trimmed));
        const trail = str.slice(str.indexOf(trimmed) + trimmed.length);
        return lead + trimmed.replace(re, fn) + trail;
      }
    }

    return str;
  }

  function tr(text) {
    if (currentLang !== 'hi') return text;
    return translateCore(text);
  }

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) return false;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.hasAttribute('data-no-i18n')) return true;
    if (el.closest && el.closest('[data-no-i18n], code, pre, svg')) return true;
    return false;
  }

  function translateTextNode(node) {
    const parent = node.parentElement;
    if (!parent || shouldSkipElement(parent)) return;
    const val = node.nodeValue;
    if (!val || !val.trim()) return;

    if (currentLang === 'hi') {
      // Save original English only if we haven't already translated it
      if (node.__i18nLang !== 'hi') {
        node.__i18nOrig = val;
      }
      const next = translateCore(node.__i18nOrig !== undefined ? node.__i18nOrig : val);
      if (next !== val) {
        node.nodeValue = next;
        node.__i18nLang = 'hi';
      }
    } else if (node.__i18nOrig !== undefined) {
      if (node.nodeValue !== node.__i18nOrig) {
        node.nodeValue = node.__i18nOrig;
      }
      node.__i18nLang = 'en';
    }
  }

  function translateAttr(el, attrName) {
    if (!el || !el.getAttribute) return;
    if (el.hasAttribute('data-no-i18n')) return;
    const current = el.getAttribute(attrName);
    if (current === null) return;
    const origKey = '__i18nOrig_' + attrName;
    const langKey = '__i18nLang_' + attrName;

    if (currentLang === 'hi') {
      if (el[langKey] !== 'hi') {
        el[origKey] = current;
      }
      const next = translateCore(el[origKey] !== undefined ? el[origKey] : current);
      if (next !== current) {
        el.setAttribute(attrName, next);
        el[langKey] = 'hi';
      }
    } else if (el[origKey] !== undefined) {
      if (el.getAttribute(attrName) !== el[origKey]) {
        el.setAttribute(attrName, el[origKey]);
      }
      el[langKey] = 'en';
    }
  }

  function walkAndTranslate(root) {
    if (!root) return;
    // Element attributes
    const elements = [];
    if (root.nodeType === 1) elements.push(root);
    if (root.querySelectorAll) {
      root.querySelectorAll('[placeholder], [title], [aria-label]').forEach(el => elements.push(el));
    }
    elements.forEach(el => {
      if (el.hasAttribute('data-no-i18n')) return;
      translateAttr(el, 'placeholder');
      translateAttr(el, 'title');
      translateAttr(el, 'aria-label');
    });

    // Text nodes
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      translateTextNode(node);
    }
  }

  function updateDocumentTitle() {
    if (document.__i18nOrigTitle === undefined) {
      document.__i18nOrigTitle = document.title;
    }
    if (currentLang === 'hi') {
      document.title = translateCore(document.__i18nOrigTitle);
    } else {
      document.title = document.__i18nOrigTitle;
    }
  }

  function updateSwitcherUI() {
    document.querySelectorAll('.lang-switch-btn').forEach(btn => {
      const isMatch = btn.getAttribute('data-lang') === currentLang;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
    });
    document.documentElement.lang = currentLang;
    document.documentElement.setAttribute('data-lang', currentLang);
  }

  function applyTranslations(root) {
    if (isApplying) return;
    isApplying = true;
    try {
      updateDocumentTitle();
      updateSwitcherUI();
      walkAndTranslate(root || document.body);
    } finally {
      isApplying = false;
    }
  }

  function startObserver() {
    if (observer || typeof MutationObserver === 'undefined') return;
    observer = new MutationObserver(() => {
      if (isApplying || currentLang !== 'hi') return;
      if (pendingTimer) clearTimeout(pendingTimer);
      pendingTimer = setTimeout(() => {
        pendingTimer = null;
        if (currentLang === 'hi') applyTranslations(document.body);
      }, 25);
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function setLang(lang) {
    const next = SUPPORTED.includes(lang) ? lang : 'en';
    const changed = next !== currentLang;
    currentLang = next;
    try { localStorage.setItem(STORAGE_KEY, next); } catch (e) { /* ignore */ }

    applyTranslations(document.body);

    if (changed && typeof window.onLanguageChange === 'function') {
      try { window.onLanguageChange(next); } catch (e) { console.warn('onLanguageChange error:', e); }
      // Re-apply after any synchronous re-render
      applyTranslations(document.body);
    }
    if (changed && typeof window.showToast === 'function') {
      const msg = next === 'hi' ? 'भाषा हिंदी में बदल गई।' : 'Language changed to English.';
      window.showToast(msg, 'info', 2200);
    }
  }

  function getLang() {
    return currentLang;
  }

  function getLocale() {
    return currentLang === 'hi' ? 'hi-IN' : 'en-IN';
  }

  function init() {
    currentLang = loadInitialLang();
    updateSwitcherUI();
    applyTranslations(document.body);
    startObserver();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  return {
    getLang,
    setLang,
    getLocale,
    tr,
    t: tr,
    applyTranslations
  };
})();

window.I18n = I18n;
