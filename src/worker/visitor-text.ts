import { isLanguage, LANGUAGES, type Language } from "../domain/organization";

/**
 * Every word a visitor reads on the pages served without signing in, in each language an
 * Organization may choose. A page speaks one language at a time (`visitorLanguage`): the one the
 * visitor's browser asks for when there is a dictionary for it, else the Organization's - and every
 * page offers the others, since whoever scans a QR on a conference poster may read only one.
 *
 * `{address}` marks where an address is shown in code type; `{name}` is the Organization's name.
 */

type NoticeKind = "unknown" | "disabled" | "deleted" | "expired" | "unsafe";

type NoticeText = { title: string; body: string; advice: string };

/**
 * What the introduction shows a picture of. `safety` is shown only while the Safety Check runs: the
 * page must not promise what this installation does not do.
 */
type FeatureId = "target" | "qr" | "units" | "visits" | "safety";

/**
 * The words inside the introduction's pictures (`illustrations.tsx`). Each sits in a space drawn
 * for it, so they are kept short; addresses and e-mail addresses in the pictures are examples, the
 * same in every language.
 */
type ArtText = {
  hero: { poster: string; posterSub: string; scan: string; before: string; today: string; noReprint: string };
  target: {
    title: string;
    old: string;
    new: string;
    cancel: string;
    confirm: string;
    history: string;
    changed: string;
    created: string;
  };
  qr: { squares: string; dots: string; organizationLogo: string; unitLogo: string; carries: string };
  units: {
    unit: string;
    kind: string;
    movedOn: string;
    apiKey: string;
    codes: [string, string, string];
    stays: string;
  };
  visits: {
    heading: string;
    total: string;
    noIp: string;
    countries: [string, string, string];
    phone: string;
    computer: string;
  };
  safety: { daily: string; warning: [string, string]; listed: string; goOn: string };
};

type VisitorText = {
  /** The language's own name, on the switch that leads to it. */
  languageName: string;
  /** What the switch is, for a screen reader. */
  otherLanguages: string;
  notice: Record<NoticeKind, NoticeText>;
  addressOpened: string;
  destination: string;
  continueAnyway: string;
  aboutLinks: string;
  whatIsThis: string;
  whatIsThisBody: string;
  password: {
    title: string;
    enter: string;
    label: string;
    open: string;
    show: string;
    hide: string;
    wrong: string;
    tooMany: string;
  };
  landing: {
    signIn: string;
    signInToManage: string;
    headline: string;
    headlineStress: string;
    lead: string;
    howItWorks: string;
    howItWorksLead: string;
    steps: { title: string; text: string }[];
    forUnits: string;
    forUnitsLead: string;
    /** In the order shown, each beside its picture (`illustrations.tsx`). */
    features: { id: FeatureId; title: string; text: string }[];
    developers: string;
    apiDocs: string;
    openedOne: string;
    openedOneBody: string;
    /** The picture at the top: what it shows, and the label on the address printed in it. */
    hero: { label: string; printed: string };
    art: ArtText;
    description: string;
  };
};

const en: VisitorText = {
  aboutLinks: "About {name}'s links",
  addressOpened: "Address you opened",
  continueAnyway: "I understand the risk, continue anyway",
  destination: "Destination",
  landing: {
    apiDocs: "API documentation",
    art: {
      hero: {
        before: "March",
        noReprint: "No reprint needed",
        poster: "Conference 2027",
        posterSub: "Programme & registration",
        scan: "Scan for the programme",
        today: "Today"
      },
      qr: {
        carries: "The QR carries the link, never the destination",
        dots: "Dots",
        organizationLogo: "Organization's logo",
        squares: "Squares",
        unitLogo: "Unit's logo"
      },
      safety: {
        daily: "Checked again every day",
        goOn: "Continue anyway",
        listed: "Listed by Safe Browsing",
        warning: ["The destination", "may be unsafe"]
      },
      target: {
        cancel: "Cancel",
        changed: "Mar 12 · changed",
        confirm: "Confirm",
        created: "Jan 2 · created",
        history: "History",
        new: "New destination",
        old: "Old destination",
        title: "Change destination"
      },
      units: {
        apiKey: "API key",
        codes: ["/conf-2027", "/admissions", "/report"],
        kind: "Unit",
        movedOn: "Moved on",
        stays: "People change. The links stay.",
        unit: "Communications Office"
      },
      visits: {
        computer: "Computer",
        countries: ["Vietnam", "Japan", "United States"],
        heading: "Visits · 30 days",
        noIp: "No IP stored",
        phone: "Phone",
        total: "1,284"
      }
    },
    description: "{name}'s permanent links and QR codes: printed once, pointed wherever they need to go.",
    developers: "Developers: see the",
    features: [
      {
        id: "target",
        text: "A link's code never changes; where it leads can, at any time. Each change is confirmed with the old and the new destination side by side, and recorded with who made it and when. A deleted link keeps its code, so nothing printed ever leads somewhere new by itself.",
        title: "Change where it leads, with care"
      },
      {
        id: "qr",
        text: "A QR code carries the link, never its destination, so it can go on posters, books and badges. It shows the organization's or the unit's logo, drawn in squares or dots, ready to print as SVG or PNG.",
        title: "QR codes with a logo"
      },
      {
        id: "units",
        text: "A link belongs to a unit - a department, an office, a journal - so it stays when whoever looked after it moves on. Each unit looks after its own links, members and API keys, and its own software can create and update links through the API.",
        title: "Owned by units, not people"
      },
      {
        id: "visits",
        text: "Openings are counted per day, by country, referring site, device and browser, leaving out the previews chat apps make on their own. No IP address, and nothing that could tell who opened a link, is kept.",
        title: "Visits, without watching visitors"
      },
      {
        id: "safety",
        text: "Every destination is checked with Google Safe Browsing when it is set, and again every day. If one is listed as phishing or malware, visitors are warned before they go on.",
        title: "Checked for safety"
      }
    ],
    forUnits: "For the units of {name}",
    forUnitsLead:
      "Accounts are invited by a unit's manager. Each unit looks after its own links, members and API keys.",
    headline: "Links and QR codes that",
    headlineStress: "last",
    hero: {
      label: "A link printed on a poster is opened on a phone, and leads to its new destination",
      printed: "Printed link"
    },
    howItWorks: "How it works",
    howItWorksLead: "Three steps, and a printed QR code never has to be printed again because its destination moved.",
    lead: "Each publication, event or article gets an address under {name}'s own domain. The address never changes; where it leads can be updated at any time, even after its QR code has been printed.",
    openedOne: "Just opened one of these links?",
    openedOneBody:
      "Every link reads {address}. If one shows an error page, check the code, or contact the unit that published it.",
    signIn: "Sign in",
    signInToManage: "Sign in to manage links",
    steps: [
      {
        text: "A unit creates a link with a short code that is easy to read and type - chosen, or made up.",
        title: "Create a link"
      },
      {
        text: "The QR code always carries the link's address, never its destination, so it can go on posters, books and badges.",
        title: "Print its QR code"
      },
      {
        text: "The destination can change at any time. Printed codes keep working; every change records who made it and when.",
        title: "Change where it leads"
      }
    ]
  },
  languageName: "English",
  notice: {
    deleted: {
      advice: "The unit that published it has deleted it. If you need its content, please contact them.",
      body: "This link has been deleted and no longer leads anywhere.",
      title: "This link was deleted"
    },
    disabled: {
      advice: "The unit that published it has switched it off. If you need its content, please contact them.",
      body: "This link has been switched off and no longer leads anywhere.",
      title: "This link is switched off"
    },
    expired: {
      advice: "It could only be used until a date its publisher set. If you still need it, please contact them.",
      body: "This link has expired and no longer leads anywhere.",
      title: "This link has expired"
    },
    unknown: {
      advice:
        "Check each character, especially look-alikes such as 0 and o, 1 and l. If you scanned it from something printed, tell whoever published it.",
      body: "This link does not exist. Please check the address you typed or scanned.",
      title: "Link not found"
    },
    unsafe: {
      advice: "Only go on if you trust this page, and do not enter a password or personal details there.",
      body: "Google Safe Browsing lists the page this link leads to as possibly harmful - phishing or malware.",
      title: "The destination may be unsafe"
    }
  },
  otherLanguages: "Read this page in",
  password: {
    enter: "Enter the password its publisher gave you.",
    hide: "Hide password",
    label: "Password",
    open: "Open",
    show: "Show password",
    title: "This link needs a password",
    tooMany: "Too many wrong tries. Please wait a minute and try again.",
    wrong: "Wrong password."
  },
  whatIsThis: "What is this?",
  whatIsThisBody:
    "{name}'s own permanent links and QR codes. Every link reads {address} and is managed by one of its units."
};

const vi: VisitorText = {
  aboutLinks: "Về liên kết của {name}",
  addressOpened: "Địa chỉ bạn đã mở",
  continueAnyway: "Tôi hiểu rủi ro, vẫn tiếp tục",
  destination: "Trang đích",
  landing: {
    apiDocs: "tài liệu API",
    art: {
      hero: {
        before: "Tháng 3",
        noReprint: "Không cần in lại",
        poster: "Hội thảo 2027",
        posterSub: "Chương trình & đăng ký",
        scan: "Quét để xem chương trình",
        today: "Hôm nay"
      },
      qr: {
        carries: "QR chứa link, không chứa trang đích",
        dots: "Chấm tròn",
        organizationLogo: "Logo tổ chức",
        squares: "Ô vuông",
        unitLogo: "Logo đơn vị"
      },
      safety: {
        daily: "Kiểm tra lại mỗi ngày",
        goOn: "Vẫn tiếp tục",
        listed: "Bị Safe Browsing liệt kê",
        warning: ["Trang đích có thể", "không an toàn"]
      },
      target: {
        cancel: "Hủy",
        changed: "12/3 · đổi đích",
        confirm: "Xác nhận",
        created: "2/1 · tạo link",
        history: "Lịch sử",
        new: "Đích mới",
        old: "Đích cũ",
        title: "Đổi đích"
      },
      units: {
        apiKey: "Khóa API",
        codes: ["/hoi-thao", "/tuyen-sinh", "/bao-cao"],
        kind: "Đơn vị",
        movedOn: "Đã chuyển đi",
        stays: "Người đổi, link vẫn ở lại.",
        unit: "Phòng Truyền thông"
      },
      visits: {
        computer: "Máy tính",
        countries: ["Việt Nam", "Nhật Bản", "Hoa Kỳ"],
        heading: "Lượt mở · 30 ngày",
        noIp: "Không lưu IP",
        phone: "Điện thoại",
        total: "1.284"
      }
    },
    description: "Liên kết và mã QR bền vững của {name} - in một lần, đổi trang đích bất cứ lúc nào.",
    developers: "Lập trình viên: xem",
    features: [
      {
        id: "target",
        text: "Mã liên kết không bao giờ đổi; nơi nó dẫn tới thì đổi được bất cứ lúc nào. Mỗi lần đổi đều phải xác nhận, thấy rõ trang đích cũ và mới, và được ghi lại ai đổi, khi nào. Liên kết đã xóa vẫn giữ mã, nên thứ đã in không bao giờ tự dẫn sang chỗ khác.",
        title: "Đổi đích có kiểm soát"
      },
      {
        id: "qr",
        text: "Mã QR luôn chứa địa chỉ của liên kết, không chứa trang đích, nên in được lên poster, sách, thẻ hội nghị. QR mang logo của tổ chức hoặc của đơn vị, vẽ bằng ô vuông hoặc chấm tròn, tải về SVG hoặc PNG để in.",
        title: "QR có logo"
      },
      {
        id: "units",
        text: "Liên kết thuộc về một đơn vị - một phòng ban, một văn phòng, một tạp chí - nên vẫn ở lại khi người phụ trách đổi việc. Mỗi đơn vị quản lý liên kết, thành viên và khóa API của mình; phần mềm của đơn vị có thể tạo và cập nhật liên kết qua API.",
        title: "Của đơn vị, không của cá nhân"
      },
      {
        id: "visits",
        text: "Lượt mở được đếm theo ngày, quốc gia, nguồn giới thiệu, thiết bị và trình duyệt, bỏ qua các lượt xem trước của Zalo, Facebook, Messenger. Không lưu địa chỉ IP hay bất cứ thông tin nào nhận ra được người mở liên kết.",
        title: "Đếm lượt mở, không theo dõi người xem"
      },
      {
        id: "safety",
        text: "Mỗi trang đích được đối chiếu với Google Safe Browsing khi đặt, và lại mỗi ngày. Nếu trang bị xếp vào danh sách lừa đảo hoặc mã độc, người mở được cảnh báo trước khi đi tiếp.",
        title: "Kiểm tra an toàn"
      }
    ],
    forUnits: "Dành cho các đơn vị của {name}",
    forUnitsLead:
      "Tài khoản do quản lý đơn vị mời. Mỗi đơn vị quản lý liên kết, thành viên và khóa API của riêng mình.",
    headline: "Liên kết và mã QR",
    headlineStress: "bền vững",
    hero: {
      label: "Một liên kết in trên poster được mở trên điện thoại, và dẫn tới trang đích mới của nó",
      printed: "Liên kết đã in"
    },
    howItWorks: "Cách hoạt động",
    howItWorksLead: "Ba bước, và mã QR đã in không bao giờ phải in lại vì đổi trang đích.",
    lead: "Mỗi ấn phẩm, sự kiện, bài báo có một địa chỉ dưới tên miền của {name}. Địa chỉ ấy không bao giờ đổi; nơi nó dẫn tới thì cập nhật được bất cứ lúc nào, kể cả sau khi mã QR đã được in.",
    openedOne: "Bạn vừa mở một liên kết như thế này?",
    openedOneBody:
      "Mọi liên kết có dạng {address}. Nếu một liên kết đưa bạn tới trang báo lỗi, hãy kiểm tra lại mã, hoặc liên hệ đơn vị đã phát hành nó.",
    signIn: "Đăng nhập",
    signInToManage: "Đăng nhập để quản lý liên kết",
    steps: [
      {
        text: "Một đơn vị tạo liên kết với một mã ngắn, dễ đọc, dễ gõ - tự đặt hoặc để hệ thống tạo.",
        title: "Tạo liên kết"
      },
      {
        text: "Mã QR luôn chứa địa chỉ của liên kết, không chứa trang đích, nên có thể in lên poster, sách, thẻ hội nghị.",
        title: "In mã QR"
      },
      {
        text: "Trang đích có thể thay bất cứ lúc nào. Mã đã in vẫn dùng được; mỗi lần đổi đều ghi lại ai đổi và khi nào.",
        title: "Đổi đích khi cần"
      }
    ]
  },
  languageName: "Tiếng Việt",
  notice: {
    deleted: {
      advice:
        "Đơn vị phát hành đã xóa liên kết này. Nếu bạn cần nội dung của nó, hãy liên hệ đơn vị đã in hoặc gửi liên kết cho bạn.",
      body: "Liên kết này đã bị xóa và không còn dẫn tới đâu.",
      title: "Liên kết đã bị xóa"
    },
    disabled: {
      advice:
        "Đơn vị phát hành đã tắt liên kết này. Nếu bạn cần nội dung của nó, hãy liên hệ đơn vị đã in hoặc gửi liên kết cho bạn.",
      body: "Liên kết này đã bị tắt và hiện không dẫn tới đâu.",
      title: "Liên kết đã bị tắt"
    },
    expired: {
      advice:
        "Liên kết chỉ dùng được đến một ngày do đơn vị phát hành đặt. Nếu bạn vẫn cần nó, hãy liên hệ đơn vị đã in hoặc gửi liên kết cho bạn.",
      body: "Liên kết này đã hết hạn và hiện không dẫn tới đâu.",
      title: "Liên kết đã hết hạn"
    },
    unknown: {
      advice:
        "Hãy kiểm tra lại từng ký tự, nhất là các chữ dễ nhầm như 0 và o, 1 và l. Nếu bạn quét từ một ấn phẩm, hãy báo cho đơn vị đã phát hành ấn phẩm đó.",
      body: "Liên kết này không tồn tại. Vui lòng kiểm tra lại địa chỉ bạn đã gõ hoặc quét.",
      title: "Không tìm thấy liên kết"
    },
    unsafe: {
      advice:
        "Liên kết đã được đánh dấu để đơn vị quản lý kiểm tra. Chỉ tiếp tục nếu bạn tin trang này, và đừng nhập mật khẩu hay thông tin cá nhân ở đó.",
      body: "Google Safe Browsing xếp trang mà liên kết này dẫn tới vào danh sách có thể gây hại - lừa đảo hoặc mã độc.",
      title: "Trang đích có thể không an toàn"
    }
  },
  otherLanguages: "Xem trang này bằng",
  password: {
    enter: "Nhập mật khẩu mà đơn vị phát hành đã gửi cho bạn.",
    hide: "Ẩn mật khẩu",
    label: "Mật khẩu",
    open: "Mở liên kết",
    show: "Hiện mật khẩu",
    title: "Liên kết cần mật khẩu",
    tooMany: "Nhập sai quá nhiều lần. Hãy đợi một phút rồi thử lại.",
    wrong: "Mật khẩu không đúng."
  },
  whatIsThis: "Đây là gì?",
  whatIsThisBody:
    "Hệ thống liên kết và mã QR bền vững của {name}. Mỗi liên kết có dạng {address} và được một đơn vị của {name} quản lý."
};

const VISITOR_TEXT: Record<Language, VisitorText> = { en, vi };

/** The words of one language. */
const textFor = (language: Language): VisitorText => VISITOR_TEXT[language];

/** One entry of an `Accept-Language` header: the language's primary subtag and its weight. */
const parseWanted = (part: string): { language: string; weight: number } => {
  const [tag = "", ...parameters] = part.trim().split(";");
  const weight = parameters.map((parameter) => parameter.trim()).find((parameter) => parameter.startsWith("q="));
  return { language: tag.trim().toLowerCase().split("-")[0] ?? "", weight: weight ? Number(weight.slice(2)) : 1 };
};

/**
 * The language a visitor reads a page in: the one they chose with `?lang=`, else the first their
 * browser asks for that there is a dictionary for, else the Organization's.
 */
const visitorLanguage = (
  organization: Language,
  chosen: string | undefined,
  acceptLanguage: string | undefined
): Language => {
  if (isLanguage(chosen)) {
    return chosen;
  }
  const wanted = (acceptLanguage ?? "")
    .split(",")
    .map(parseWanted)
    .filter(({ weight }) => weight > 0)
    .sort((a, b) => b.weight - a.weight)
    .map(({ language }) => language)
    .find(isLanguage);
  return wanted ?? organization;
};

/** The languages a page offers to switch to: every one but its own. */
const otherLanguages = (language: Language): Language[] => LANGUAGES.filter((other) => other !== language);

/** A sentence with the Organization's name put in. */
const named = (sentence: string, name: string): string => sentence.replaceAll("{name}", name);

export type { ArtText, FeatureId, NoticeKind, VisitorText };
export { named, otherLanguages, textFor, visitorLanguage };
