"""Content for the Rewards and Play games. Facts are public, well-established ones; keep them that way."""

# World Tour: 16 countries from west to east. language is set only where one national language is unambiguous.
COUNTRIES = [
    {"code": "MX", "name": "Mexico", "flag": "🇲🇽", "capital": "Mexico City", "currency": "Mexican peso", "language": "Spanish", "dish": "Mole poblano", "craft": "Talavera pottery"},
    {"code": "US", "name": "United States", "the": True, "flag": "🇺🇸", "capital": "Washington, D.C.", "currency": "US dollar", "language": None, "dish": "Apple pie", "craft": "Quilting"},
    {"code": "CA", "name": "Canada", "flag": "🇨🇦", "capital": "Ottawa", "currency": "Canadian dollar", "language": None, "dish": "Poutine", "craft": "Inuit soapstone carving"},
    {"code": "BR", "name": "Brazil", "flag": "🇧🇷", "capital": "Brasília", "currency": "Brazilian real", "language": "Portuguese", "dish": "Feijoada", "craft": "Capim dourado weaving"},
    {"code": "GB", "name": "United Kingdom", "the": True, "flag": "🇬🇧", "capital": "London", "currency": "Pound sterling", "language": None, "dish": "Fish and chips", "craft": "Harris Tweed"},
    {"code": "FR", "name": "France", "flag": "🇫🇷", "capital": "Paris", "currency": "Euro", "language": "French", "dish": "Coq au vin", "craft": "Limoges porcelain"},
    {"code": "IT", "name": "Italy", "flag": "🇮🇹", "capital": "Rome", "currency": "Euro", "language": "Italian", "dish": "Risotto alla milanese", "craft": "Murano glass"},
    {"code": "DE", "name": "Germany", "flag": "🇩🇪", "capital": "Berlin", "currency": "Euro", "language": "German", "dish": "Sauerbraten", "craft": "Black Forest cuckoo clocks"},
    {"code": "ZA", "name": "South Africa", "flag": "🇿🇦", "capital": "Pretoria", "currency": "South African rand", "language": None, "dish": "Bobotie", "craft": "Zulu beadwork"},
    {"code": "EG", "name": "Egypt", "flag": "🇪🇬", "capital": "Cairo", "currency": "Egyptian pound", "language": "Arabic", "dish": "Koshari", "craft": "Khayamiya appliqué"},
    {"code": "AE", "name": "United Arab Emirates", "the": True, "flag": "🇦🇪", "capital": "Abu Dhabi", "currency": "UAE dirham", "language": None, "dish": "Machboos", "craft": "Al Sadu weaving"},
    {"code": "IN", "name": "India", "flag": "🇮🇳", "capital": "New Delhi", "currency": "Indian rupee", "language": None, "dish": "Hyderabadi biryani", "craft": "Block printing"},
    {"code": "NP", "name": "Nepal", "flag": "🇳🇵", "capital": "Kathmandu", "currency": "Nepalese rupee", "language": "Nepali", "dish": "Dal bhat", "craft": "Lokta paper"},
    {"code": "SG", "name": "Singapore", "flag": "🇸🇬", "capital": "Singapore", "currency": "Singapore dollar", "language": None, "dish": "Hainanese chicken rice", "craft": "Peranakan beadwork"},
    {"code": "JP", "name": "Japan", "flag": "🇯🇵", "capital": "Tokyo", "currency": "Japanese yen", "language": "Japanese", "dish": "Sushi", "craft": "Washi paper"},
    {"code": "AU", "name": "Australia", "flag": "🇦🇺", "capital": "Canberra", "currency": "Australian dollar", "language": None, "dish": "Pavlova", "craft": "Aboriginal dot painting"},
]

QUESTION_KINDS = {
    "capital": "What is the capital of {name}?",
    "currency": "Which currency is used in {name}?",
    "language": "What is the main national language of {name}?",
    "dish": "Which dish is a national favourite in {name}?",
}

# Artisan cluster wheel: Indian craft clusters with Geographical Indication (GI) registration.
CLUSTERS = [
    {"slug": "channapatna", "craft": "Channapatna toys", "place": "Channapatna, Karnataka", "material": "Lacquered wood", "gift": "Desk toys and stacking sets"},
    {"slug": "moradabad", "craft": "Moradabad metal craft", "place": "Moradabad, Uttar Pradesh", "material": "Brass", "gift": "Engraved brass desk pieces"},
    {"slug": "banarasi", "craft": "Banarasi brocade", "place": "Varanasi, Uttar Pradesh", "material": "Silk with zari", "gift": "Stoles and brocade folders"},
    {"slug": "pochampally", "craft": "Pochampally ikat", "place": "Pochampally, Telangana", "material": "Tie-dyed cotton and silk", "gift": "Ikat scarves and laptop sleeves"},
    {"slug": "madhubani", "craft": "Madhubani painting", "place": "Mithila, Bihar", "material": "Natural pigments on paper", "gift": "Framed art prints and cards"},
    {"slug": "kutch", "craft": "Kutch embroidery", "place": "Kutch, Gujarat", "material": "Mirror-work thread embroidery", "gift": "Embroidered totes"},
    {"slug": "blue-pottery", "craft": "Blue pottery", "place": "Jaipur, Rajasthan", "material": "Quartz-based glazed ceramic", "gift": "Coasters and mugs"},
    {"slug": "pashmina", "craft": "Kashmir Pashmina", "place": "Kashmir", "material": "Fine goat wool", "gift": "Shawls and mufflers"},
    {"slug": "kondapalli", "craft": "Kondapalli toys", "place": "Kondapalli, Andhra Pradesh", "material": "Soft tella poniki wood", "gift": "Hand-painted figurines"},
    {"slug": "bidriware", "craft": "Bidriware", "place": "Bidar, Karnataka", "material": "Blackened alloy with silver inlay", "gift": "Card holders and boxes"},
    {"slug": "dhokra", "craft": "Bastar Dhokra", "place": "Bastar, Chhattisgarh", "material": "Lost-wax cast bell metal", "gift": "Figurines and paperweights"},
    {"slug": "muga", "craft": "Muga silk", "place": "Assam", "material": "Golden wild silk", "gift": "Stoles and ties"},
    {"slug": "pattachitra", "craft": "Pattachitra", "place": "Odisha", "material": "Cloth scroll painting", "gift": "Scroll art and bookmarks"},
    {"slug": "chanderi", "craft": "Chanderi fabric", "place": "Chanderi, Madhya Pradesh", "material": "Sheer silk-cotton weave", "gift": "Stoles and pocket squares"},
    {"slug": "kanchipuram", "craft": "Kanchipuram silk", "place": "Kanchipuram, Tamil Nadu", "material": "Mulberry silk with zari", "gift": "Silk scarves and folders"},
    {"slug": "aranmula", "craft": "Aranmula kannadi", "place": "Aranmula, Kerala", "material": "Polished metal-alloy mirror", "gift": "Heritage mirrors"},
]
