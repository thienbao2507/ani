// Chữ và ảnh của trang "Cuốn sách cũ" (index.html). Sửa lời thì sửa ở đây rồi tải lại trang.
// Đổi ảnh hoặc vùng cắt trong "images" thì chạy thêm: python tools/build_book_textures.py
//   "crop": [trái, trên, rộng, cao] theo pixel ảnh gốc, "size": cỡ ảnh nhúng vào trang.
// Câu dài tự xuống dòng; muốn ngắt đúng chỗ thì thêm \n vào giữa câu ở "note" hoặc "clue".
// Lá thư "Gửi Trân" nằm trong index.html. Ảnh trong hành lang là mục "walk", hình nhúng sẵn trong story/textures.js.
window.SACH_DATA = {
  "newYear": "2027-01-01",

  "images": {
    "torn": { "photo": "img-1617", "crop": [0, 0, 1350, 1800], "size": [1050, 1400] },
    "sunset": { "photo": "img-8588", "crop": [0, 0, 1350, 1800], "size": [1200, 1600] },

    "first": { "photo": "img-1617", "crop": [0, 60, 1255, 1255], "size": [600, 600] },
    "month": { "photo": "img-1848", "crop": [275, 40, 750, 750], "size": [600, 600] },
    "washer": { "photo": "img-3180", "crop": [86, 224, 424, 424], "size": [600, 600] },
    "blue": { "photo": "img-3306", "crop": [628, 118, 510, 510], "size": [600, 600] },
    "xmas": { "photo": "img-3648", "crop": [625, 252, 536, 536], "size": [600, 600] },

    "streetA": { "photo": "img-4336", "crop": [0, 0, 1350, 1800], "size": [600, 800] },
    "streetB": { "photo": "img-4366", "crop": [0, 0, 1350, 1800], "size": [600, 800] },
    "signA": { "photo": "img-6834", "crop": [0, 0, 1169, 1559], "size": [600, 800] },
    "signB": { "photo": "img-6839", "crop": [0, 0, 1294, 1725], "size": [600, 800] },
    "bridgeA": { "photo": "img-4085", "crop": [60, 420, 1035, 1380], "size": [600, 800] },
    "bridgeB": { "photo": "img-4078", "crop": [225, 0, 1350, 1800], "size": [600, 800] }
  },

  "cover": ["Bảo", "&", "Trân"],
  "openHint": "Kéo mép bìa để mở",
  "turnHint": "Kéo góc trang để lật",
  "giveUp": "Để sách tự nhớ",
  "sound": { "on": "Bật tiếng", "off": "Tắt tiếng", "pick": "Đổi đĩa nhạc" },

  "room": {
    "enterHint": "Cuộn hoặc chạm máy đĩa than để chọn nhạc",
    "swipeEnter": "Vuốt lên hoặc chạm máy đĩa than để chọn nhạc",
    "rackTitle": "Chọn một đĩa nhạc",
    "rackSkip": "Để sau, đi tìm cuốn sách",
    "placeArmHint": "Kéo cần kim đặt lên đĩa than",
    "placeArmTouch": "Chạm giữ cần kim rồi kéo lên đĩa than",
    "nowPlaying": "Đang quay"
  },

  "quest": {
    "seek": "Nó không nằm trên bàn đâu. Thử tìm nơi ấm nhất, rồi nhìn theo vệt sáng.",
    "lamp": "Thử xoay chao đèn xem sao",
    "crate": "Có hai đứa đang canh thứ gì phía sau",
    "key": "Ai giấu ở đây vậy ta",
    "lock": "Cáo với mèo còn ngồi ở một chỗ nữa",
    "pull": "Nhẹ tay thôi nha",
    "wake": "Chắc tại hơi vội… nhưng tìm thấy rồi.",
    "help": "Chỉ giùm chỗ này với",
    "keys": { "seek": "Lại gần chiếc đèn bàn", "lamp": "Xoay chao đèn về phía thùng đĩa", "crate": "Lật hàng đĩa trong thùng", "key": "Cầm chìa khoá đồng", "lock": "Tra chìa vào ổ khoá của hộc tủ", "pull": "Rút cuốn sách ra khỏi hộc" }
  },

  // Ổ khoá số trên cuốn sách và cột đèn nở hoa. "since" là ngày bắt đầu đếm, con số tự tính theo hôm mở trang.
  // "meaning" hiện dưới con số: {n} là số ngày hôm nay, {next} là số ngày của hôm sau, {since} là ngày bắt đầu đếm.
  "signal": {
    "since": "2024-04-25",
    "held": "Tìm được rồi mà nó còn khoá",
    "spin": "Kéo để xoay cây đèn. Đứng đúng chỗ thì cánh hoa mới xếp thành số.",
    "spinTouch": "Vuốt ngang để xoay cây đèn. Đứng đúng chỗ thì cánh hoa mới xếp thành số.",
    "behind": "Số này đang quay lưng lại, vòng qua phía bên kia thử",
    "left": ["Còn một số nữa thôi", "Còn hai số nữa", "Còn ba số nữa"],
    "dial": "{colors}. Vặn khoá theo đúng thứ tự đó.",
    "names": ["đỏ", "vàng", "xanh", "hồng"],
    "meaning": ["ngày có em, đếm từ {since}", "Mai là {next} rồi đó."],
    "keys": { "spin": "Xoay cây đèn tới con số kế tiếp", "dial": "Vặn vòng số", "tell": "Mở sách" }
  },

  "records": [
    {
      "id": "gymnopedie",
      "title": "Đêm Valse Nhẹ",
      "artist": "Erik Satie · Gymnopédie No. 1",
      "short": "Piano chậm · Hoài niệm",
      "duration": "3:03",
      "photo": "first",
      "bg": "#36251b",
      "ring": "#e8c893",
      "ringText": "#24160f",
      "discTint": "#0b0908",
      "audio": "sach/audio/music-gymnopedie.mp3"
    },
    {
      "id": "clairdelune",
      "title": "Ánh Trăng Cũ",
      "artist": "Claude Debussy · Clair de Lune",
      "short": "Piano dịu · Đêm sao",
      "duration": "5:04",
      "photo": "sunset",
      "bg": "#1a2334",
      "ring": "#cad8ec",
      "ringText": "#142032",
      "discTint": "#08090d",
      "audio": "sach/audio/music-clairdelune.mp3"
    },
    {
      "id": "romanza",
      "title": "Guitar Đêm Khuya",
      "artist": "Romanza Española · Guitar cổ điển",
      "short": "Dây nilon ấm · Mộc mạc",
      "duration": "2:30",
      "photo": "streetB",
      "bg": "#341e19",
      "ring": "#f0c99d",
      "ringText": "#281512",
      "discTint": "#0c0907",
      "audio": "sach/audio/music-romanza.mp3"
    },
    {
      "id": "nocturne",
      "title": "Đèn Vàng Phố Nhỏ",
      "artist": "Frédéric Chopin · Nocturne Op. 9 No. 2",
      "short": "Piano ấm · Lãng mạn",
      "duration": "4:31",
      "photo": "blue",
      "bg": "#1e2e2a",
      "ring": "#dce8d6",
      "ringText": "#192622",
      "discTint": "#090a09",
      "audio": "sach/audio/music-nocturne.mp3"
    }
  ],

  "intro": {
    "left": "Cuốn sách này đang quên dần.",
    "right": "Đặt mọi thứ về đúng chỗ giúp nó nhớ lại."
  },

  "torn": {
    "note": "Tấm này rách mất rồi, em ghép lại nha.",
    "done": "25.04.2024, ngày đầu tiên",
    "piece": "mảnh ảnh rách"
  },

  "match": {
    "note": "Mấy tấm này bong ra hết. Câu nào là của tấm nào?",
    "slots": [
      { "image": "first", "clue": "Nhà nhỏ, hoa nở hai bên", "alt": "khung que kem có hai bông hoa" },
      { "image": "month", "clue": "Núp sau lưng mà vẫn lộ", "alt": "một đứa ló ra sau lưng đứa kia" },
      { "image": "washer", "clue": "Giặt mấy lần cũng không phai", "alt": "hai đứa trong lồng máy giặt" },
      { "image": "blue", "clue": "Bầu trời\nvừa đủ hai đứa", "alt": "phòng xanh nhìn từ trên xuống" },
      { "image": "xmas", "clue": "Mỗi đứa góp một nửa", "alt": "hai cánh tay ghép thành trái tim" }
    ],
    "done": ["Khỏi cần ghi ngày.", "Tấm nào cũng có em."]
  },

  "pairs": {
    "note": "Cùng một chỗ, anh một tấm, em một tấm.",
    "slots": [
      { "his": "streetA", "hers": "streetB", "place": "Phố vừa lên đèn", "alt": "em cầm ly nước giữa phố", "hisAlt": "anh giơ hai ngón tay giữa phố" },
      { "his": "signA", "hers": "signB", "place": "Dưới biển chỉ đường", "alt": "em ngồi cạnh biển gỗ", "hisAlt": "anh ngồi trên mái ngói" },
      { "his": "bridgeA", "hers": "bridgeB", "place": "Cầu tre giữa đồng", "alt": "em ngồi trên cầu tre", "hisAlt": "anh ngồi trên cầu tre" }
    ],
    "done": ["Lần sau chụp chung", "một tấm nha."]
  },

  "halves": {
    "note": "Tấm cuối. Hai nửa này là của nhau.",
    "left": "nửa tấm ảnh có anh",
    "right": "nửa tấm ảnh có em"
  },

  "end": {
    "line": "Và họ sống hạnh phúc mãi mãi.",
    "stop": "Hết.",
    "again": "Đọc lại từ đầu"
  },

  "door": { "enter": "Vào đi", "number": "2027", "scroll": "Cuộn để bước tới", "swipe": "Vuốt lên để bước tới" },
  // Ảnh treo dọc lối đi, cứ hai tấm liền nhau thì treo chung một cổng: bên trái rồi bên phải.
  "walk": [
    { "photo": "img-4336", "caption": "Phố cổ lúc vừa lên đèn" },
    { "photo": "img-4366", "caption": "Ly nước Mót và một cú giật mình" },
    { "photo": "img-3936", "caption": "Cuốn lịch dừng ở ngày 25" },
    { "photo": "img-3941", "caption": "Sinh nhật Su" },
    { "photo": "img-6076", "caption": "Anh ôm cả hồ cá" },
    { "photo": "img-6761", "caption": "Em ôm cái phao" },
    { "photo": "img-6834", "caption": "Anh nhìn mái ngói" },
    { "photo": "img-6839", "caption": "Em đang ngồi ở Hội An" },
    { "photo": "img-4085", "caption": "Anh nhìn ra đồng" },
    { "photo": "img-4078", "caption": "Em nhìn vào máy ảnh" },
    { "photo": "img-5609", "caption": "Hết phim, mất luôn mắt kính" },
    { "photo": "img-3811", "caption": "Tiệm cà phê Nhà Ngoại Rô" },
    { "photo": "img-2266", "caption": "Lần đầu dẫn em về quê anh, Quảng Nam" },
    { "photo": "fullsizerender", "caption": "Tấm này sếp lớn chụp" },
    { "photo": "img-2798", "caption": "Về xóa người khờ" },
    { "photo": "img-6850", "caption": "Chùa Cầu" },
    { "photo": "img-1082", "caption": "Câu chuyện tưởng hình cưới" },
    { "photo": "img-1090", "caption": "Chắc chắn là hình cưới" },
    { "photo": "img-2483", "caption": "Giữa đồng lúa" },
    { "photo": "img-8588", "caption": "Mặt trời lặn, rồi lại mọc" }
  ],

  // Trang phải của cuốn sách 2027. "note" là dòng viết tay hiện ra ngay sau khi clip bắn tim đậu xuống trang trái.
  "last": { "year": "2027", "note": "Hãy khóc đi, tại vì anh vẫn ở kế bên em.", "more": "Còn tiếp", "left": "Còn {} nữa là sang năm 2027", "now": "Chúc mừng năm mới 2027!", "again": "Đọc lại từ đầu" },

  // Đoạn phim chữ chạy ở cảnh cuối (film.js), chiếu lên trang trái còn trắng của cuốn sách nằm trên cỏ.
  // Sửa lời thì chỉ cần tải lại trang. Đổi ảnh, vùng cắt hay đoạn video thì chạy thêm: python tools/build_film_textures.py
  "film": {
    "empty": ["Trang", "này", "còn", "trống"],
    "need": { "say": "Chỉ cần", "swap": ["một chuyến đi", "một bữa ngon"], "you": "em", "shots": ["scooter", "bday"] },
    "look": "Nhìn đâu cũng thấy em",
    "find": { "query": "Tìm người hay cười", "many": 8000000000, "units": ["người", "nghìn người", "triệu người", "tỷ người"], "one": "đúng một người" },
    "focus": ["Chỉ lấy nét", "em"],
    "trips": ["Chuyến này", "rủ chuyến kia"],
    "keep": ["Giữ", "hết mấy ngày này"],
    "names": ["Bảo", "Trân"],
    "gather": "Gom vào một cuốn sách",
    "missing": "Còn thiếu một tấm",
    "talk": "Anh nói không hay",
    "hand": "nên nói bằng tay",
    "skip": "Bỏ qua",
    "again": "Xem lại đoạn phim",
    "alt": "Đoạn phim ngắn: ảnh hai đứa chạy theo từng câu chữ, cuối cùng Bảo bắn tim bằng ngón tay.",

    // Clip Bảo bắn tim. "heart": giây thứ mấy thì ngón tay chụm thành trái tim, "tip": trái tim đó nằm đâu trong khung hình (0 đến 1).
    "clip": { "video": "2aobormu6x4xi0z6e9ocbxqhuis8s5arc18atqe42", "heart": 2.77, "tip": [0.36, 0.475] },
    // Tấm được bấm vào để lấy nét: màn ngang và màn dọc mỗi bên một tấm. "face": khung ngắm bám vào mặt [trái, trên, rộng, cao] (0 đến 1).
    "hero": {
      "wide": { "id": "hoian", "photo": "2aobormud5mjpjl85npereld9l5tdf24hiwupxle14", "crop": [0, 60, 2560, 1440], "size": [1920, 1080], "face": [0.432, 0.15, 0.175, 0.41] },
      "tall": { "id": "xmas", "photo": "2aobormu6xbuhpnjxs8faklfzdxguqrnmxhwjvfe4", "crop": [440, 0, 1180, 2556], "size": [900, 1950], "face": [0.315, 0.255, 0.275, 0.17] }
    },
    "photos": {
      "xmas": { "photo": "2aobormu6xbuhpnjxs8faklfzdxguqrnmxhwjvfe4", "crop": [350, 480, 1350, 1800], "size": [420, 560] },
      "bday": { "photo": "2aobormu6xeaskbgjhbkrnenwz87bv8h98qs9spg3", "crop": [50, 700, 1390, 1853], "size": [420, 560] },
      "desk": { "photo": "2aobormu6xs5gy65shrtfk5mmhx34dknnfbkmywu5", "crop": [250, 560, 1050, 1400], "size": [420, 560] },
      "mirror": { "photo": "2aobormud56xvrejkksrw9yuncsdhmj4uhpgmsrg6", "crop": [90, 90, 1740, 2320], "size": [420, 560] },
      "cable": { "photo": "2aobormud5mcxgvzabd5keajqs4dbxs3wmobpxdk7", "crop": [170, 540, 1500, 2000], "size": [420, 560] },
      "cable2": { "photo": "2aobormud4tmzmrmcymfsucjskjot58d933ig0uc8", "crop": [130, 420, 1600, 2133], "size": [420, 560] },
      "booth": { "photo": "2aobormud4waxuiuke6knt3kvekiycd1k9obzwzs9", "crop": [890, 280, 730, 973], "size": [420, 560] },
      "booth2": { "photo": "2aobormud4waxuiuke6knt3kvekiycd1k9obzwzs9", "crop": [890, 1300, 730, 973], "size": [420, 560] },
      "stars": { "photo": "2aobormud4qdxdx2lwrolwcq9enheadlpjyrjy9y10", "crop": [60, 300, 770, 1027], "size": [420, 560] },
      "stars2": { "photo": "2aobormud4qdxdx2lwrolwcq9enheadlpjyrjy9y10", "crop": [60, 1430, 770, 1027], "size": [420, 560] },
      "stars3": { "photo": "2aobormud4qdxdx2lwrolwcq9enheadlpjyrjy9y10", "crop": [905, 1430, 770, 1027], "size": [420, 560] },
      "lantern": { "photo": "2aobormud55a1dviamg4gehwp9jqzpsunuajslrk11", "crop": [150, 220, 1400, 1867], "size": [420, 560] },
      "scooter": { "photo": "2aobormud5cgkmluhmsetfqmerrz2bl8t5t336ni12", "crop": [420, 1120, 1070, 1427], "size": [420, 560] },
      "yellow": { "photo": "2aobormud5l6tyuxfkci4ysibpmhqtiu3jwobyza13", "crop": [110, 1040, 1120, 1493], "size": [420, 560] },
      "hoian": { "photo": "2aobormud5mjpjl85npereld9l5tdf24hiwupxle14", "crop": [720, 60, 1290, 1720], "size": [420, 560] },
      "flower": { "photo": "2aobormud5mjpjl85nperf4hlimi9cnts7kaa1qw15", "crop": [230, 620, 1290, 1720], "size": [420, 560] },
      "flower2": { "photo": "2aobormud5l6tyuxfkci4ycxhcwrpzsb04v0xw9i16", "crop": [640, 250, 1180, 1573], "size": [420, 560] },
      "flower3": { "photo": "2aobormud5l6tyuxfkci4ycge5uy96lfho4g8a1w18", "crop": [330, 820, 1140, 1520], "size": [420, 560] },
      "sign": { "photo": "2aobormud5mcxgvzabd5keeaewglc4obxqnqsemi17", "crop": [480, 60, 2080, 1560], "size": [640, 480] },
      "fall": { "photo": "2aobormud6hphdmhsvzc66c2ktoppzht5rrssbvo19", "crop": [580, 900, 1120, 1493], "size": [420, 560] },
      "fall2": { "photo": "2aobormud6hphdmhsvzc66atufnzr1p0u8itgtnq20", "crop": [800, 1440, 840, 1120], "size": [420, 560] },
      "bridge": { "photo": "2aobormud73qmuihz5prkebuchb8e44dfgmsrkmo21", "crop": [600, 230, 1960, 1470], "size": [640, 480] },
      "bridge2": { "photo": "2aobormud73qmuihz5prkevtxpjzgaibesy5plvo22", "crop": [1430, 520, 900, 1200], "size": [420, 560] },
      "draw": { "photo": "2aobormud5plcibu2b0vfnemhckyabwikthprym023", "crop": [0, 0, 1920, 2560], "size": [420, 560] },
      "draw2": { "photo": "2aobormud6fywbwsoaudqfri8jhnpytctjndhcco24", "crop": [0, 0, 1920, 2560], "size": [420, 560] },
      "tet": { "photo": "2aobormud6hd774nwtcesp403afvsfewjodc0rxa25", "crop": [560, 60, 1380, 1840], "size": [420, 560] },
      "kiss": { "photo": "2aobormud6hd774nwtcesowfqmzgv6gylcp5fcxq26", "crop": [0, 200, 1456, 1941], "size": [420, 560] },
      "kiss2": { "photo": "2aobormud6fywbwsoaudqfmh2byic7kqnbqjtwro28", "crop": [120, 330, 1230, 1640], "size": [420, 560] },
      "sunset": { "photo": "2aobormud74pbrqb9hgdr4tvpxgqojdv2lzkvwue27", "crop": [560, 0, 1445, 1926], "size": [420, 560] },
      "cafe": { "photo": "1i3qk2t39-52akhn", "crop": [60, 100, 1270, 1693], "size": [420, 560] },
      "plush": { "photo": "5580cf4c-8f8b-413a-bb13-c8dd8b476d06", "crop": [0, 0, 1014, 1014], "size": [480, 480] },
      "grad": { "photo": "99b91363-f77d-4ec1-bbc4-fb945058435f", "crop": [30, 40, 790, 1053], "size": [420, 560] },
      "grad2": { "photo": "dsc0095140326", "crop": [150, 480, 900, 1200], "size": [420, 560] },
      "grad3": { "photo": "dsc0138140326", "crop": [60, 700, 800, 1067], "size": [420, 560] },
      "cabin": { "photo": "fullsizerender", "crop": [440, 110, 930, 1240], "size": [420, 560] },
      "tet2": { "photo": "img-1030", "crop": [0, 400, 1011, 1348], "size": [420, 560] },
      "tet3": { "photo": "img-1090", "crop": [0, 220, 1011, 1348], "size": [420, 560] },
      "helmet": { "photo": "img-1147", "crop": [120, 0, 1200, 1600], "size": [420, 560] },
      "gate": { "photo": "img-2249", "crop": [0, 0, 1020, 1020], "size": [480, 480] },
      "night": { "photo": "img-2393", "crop": [0, 0, 1020, 1020], "size": [480, 480] },
      "rice": { "photo": "img-2483", "crop": [0, 0, 1020, 1020], "size": [480, 480] },
      "tree": { "photo": "img-2715", "crop": [0, 0, 1350, 1800], "size": [420, 560] },
      "beach": { "photo": "img-2798", "crop": [560, 0, 1012, 1350], "size": [420, 560] },
      "lift": { "photo": "img-3644", "crop": [60, 180, 1215, 1620], "size": [420, 560] },
      "flags": { "photo": "img-3811", "crop": [130, 790, 750, 1000], "size": [420, 560] },
      "su": { "photo": "img-3941", "crop": [560, 30, 720, 960], "size": [420, 560] },
      "field": { "photo": "img-4078", "crop": [400, 420, 900, 1200], "size": [420, 560] },
      "street": { "photo": "img-4366", "crop": [130, 400, 1050, 1400], "size": [420, 560] },
      "cap": { "photo": "img-4598", "crop": [0, 360, 1080, 1440], "size": [420, 560] },
      "cinema": { "photo": "img-5609", "crop": [330, 640, 870, 1160], "size": [420, 560] },
      "float": { "photo": "img-6761", "crop": [170, 130, 1110, 1480], "size": [420, 560] },
      "sign2": { "photo": "img-6839", "crop": [270, 430, 900, 1200], "size": [420, 560] },
      "love": { "photo": "img-6851", "crop": [110, 540, 940, 1253], "size": [420, 560] },
      "dusk": { "photo": "img-8588", "crop": [100, 180, 1160, 1547], "size": [420, 560] }
    },
    "wall": ["xmas", "bday", "hoian", "yellow", "desk", "kiss", "cable2", "booth", "flower", "stars", "mirror", "draw2", "fall2", "bridge2", "tet", "scooter", "grad", "street", "cafe", "float", "grad3", "tet2", "rice", "field", "sign2", "su", "tree", "beach", "love", "tet3", "helmet", "cinema", "plush", "grad2", "night", "flags", "gate", "lift", "cabin", "stars3"],
    "smile": ["desk", "draw2", "sign2", "scooter", "field", "flags"],
    "road": ["cable", "lantern", "scooter", "sign", "flower3", "bridge", "fall", "sunset", "float", "flower2", "beach", "dusk"],
    "around": ["booth2", "tet", "stars2", "kiss2", "draw", "booth", "cap", "stars3", "cafe", "mirror"]
  }
};
