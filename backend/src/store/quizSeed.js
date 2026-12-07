// TASK-02 (Lab 5): Анхны асуултууд — collection хоосон үед нэг удаа MongoDB-д үүснэ.
export const SEED_QUESTIONS = [
  {
    "id": "Q01",
    "unitId": "UN04",
    "type": "MULTIPLE_CHOICE",
    "questionText": "HTML-д <div> элемент ямар төрлийн элемент вэ?",
    "codeSnippet": null,
    "options": [
      "Inline элемент",
      "Block элемент",
      "Inline-block элемент",
      "Flex элемент"
    ],
    "correctAnswer": "Block элемент",
    "explanation": "<div> нь block-level элемент бөгөөд шинэ мөрөөс эхэлнэ.",
    "xpReward": 10
  },
  {
    "id": "Q02",
    "unitId": "UN04",
    "type": "TRUE_FALSE",
    "questionText": "CSS-д class selector нь # тэмдэгтээр эхэлдэг.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Худал",
    "explanation": "Class selector нь . (цэг) тэмдэгтээр эхэлнэ. # нь id selector юм.",
    "xpReward": 10
  },
  {
    "id": "Q03",
    "unitId": "UN04",
    "type": "CODE_OUTPUT",
    "questionText": "Доорх кодын гаралт юу вэ?",
    "codeSnippet": "console.log(typeof []);",
    "options": [
      "array",
      "object",
      "undefined",
      "string"
    ],
    "correctAnswer": "object",
    "explanation": "JavaScript-д массив нь object төрлийн утга юм.",
    "xpReward": 10
  },
  {
    "id": "Q04",
    "unitId": "UN04",
    "type": "MULTIPLE_CHOICE",
    "questionText": "CSS Flexbox-д justify-content: center; юу хийдэг вэ?",
    "codeSnippet": null,
    "options": [
      "Босоо чиглэлд голлуулна",
      "Хэвтээ чиглэлд голлуулна (main axis)",
      "Элементийг нуулна",
      "Фонтын хэмжээг өөрчилнө"
    ],
    "correctAnswer": "Хэвтээ чиглэлд голлуулна (main axis)",
    "explanation": "justify-content нь main axis (анхдагчаар хэвтээ)-ийн дагуу элементүүдийг байрлуулна.",
    "xpReward": 10
  },
  {
    "id": "Q05",
    "unitId": "UN05",
    "type": "MULTIPLE_CHOICE",
    "questionText": "JavaScript дээр 'const' түлхүүр үг ямар үүрэгтэй вэ?",
    "codeSnippet": null,
    "options": [
      "Дахин утга оноох боломжгүй хувьсагч зарлах",
      "Глобал хувьсагч зарлах",
      "Функц зарлах",
      "Массив үүсгэх"
    ],
    "correctAnswer": "Дахин утга оноох боломжгүй хувьсагч зарлах",
    "explanation": "const нь тогтмол хувьсагч зарлах бөгөөд дахин утга оноох боломжгүй.",
    "xpReward": 10
  },
  {
    "id": "Q06",
    "unitId": "UN05",
    "type": "CODE_OUTPUT",
    "questionText": "Доорх кодын гаралт юу вэ?",
    "codeSnippet": "let x = 5;\nlet y = '5';\nconsole.log(x == y);",
    "options": [
      "true",
      "false",
      "undefined",
      "Error"
    ],
    "correctAnswer": "true",
    "explanation": "== оператор нь type coercion хийдэг тул 5 == '5' нь true буцаана.",
    "xpReward": 10
  },
  {
    "id": "Q07",
    "unitId": "UN06",
    "type": "MULTIPLE_CHOICE",
    "questionText": "React-д JSX гэж юу вэ?",
    "codeSnippet": null,
    "options": [
      "JavaScript XML — HTML-тэй төстэй синтакс",
      "CSS framework",
      "Серверийн хэл",
      "Өгөгдлийн сангийн query"
    ],
    "correctAnswer": "JavaScript XML — HTML-тэй төстэй синтакс",
    "explanation": "JSX нь React-д HTML-тэй төстэй бичиглэлээр UI тодорхойлох боломж олгоно.",
    "xpReward": 10
  },
  {
    "id": "Q08",
    "unitId": "UN06",
    "type": "TRUE_FALSE",
    "questionText": "React компонент заавал PascalCase нэртэй байх ёстой.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Үнэн",
    "explanation": "React нь PascalCase нэртэй функцийг компонент гэж таньдаг. Жижиг үсгээр эхэлбэл HTML tag гэж ойлгоно.",
    "xpReward": 10
  },
  // Lab 6: асуултгүй байсан нэгжүүд (UN01–UN03, UN07–UN10)
  {
    "id": "Q09",
    "unitId": "UN01",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Хөтөч дээр бичсэн домэйн нэрийг (example.com) IP хаяг руу хөрвүүлдэг систем аль вэ?",
    "codeSnippet": null,
    "options": [
      "DNS",
      "HTTP",
      "FTP",
      "SMTP"
    ],
    "correctAnswer": "DNS",
    "explanation": "DNS (Domain Name System) нь домэйн нэрийг серверийн IP хаяг руу хөрвүүлдэг.",
    "xpReward": 10
  },
  {
    "id": "Q10",
    "unitId": "UN01",
    "type": "TRUE_FALSE",
    "questionText": "Гурван давхаргат (3-tier) архитектурт өгөгдлийн сан хэрэглэгчийн хөтөч дээр шууд ажилладаг.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Худал",
    "explanation": "Өгөгдлийн сан нь серверийн талын тусдаа data tier-т байрлана; хөтөч зөвхөн presentation давхарга.",
    "xpReward": 10
  },
  {
    "id": "Q11",
    "unitId": "UN01",
    "type": "MULTIPLE_CHOICE",
    "questionText": "https://example.com/docs?page=2 хаягийн \"page=2\" хэсгийг юу гэдэг вэ?",
    "codeSnippet": null,
    "options": [
      "Протокол",
      "Домэйн",
      "Query string (асуулгын параметр)",
      "Порт"
    ],
    "correctAnswer": "Query string (асуулгын параметр)",
    "explanation": "? тэмдэгтийн дараах key=value хосууд нь query string юм.",
    "xpReward": 10
  },
  {
    "id": "Q12",
    "unitId": "UN02",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Шинэ өгөгдөл үүсгэхэд ихэвчлэн ашигладаг HTTP method аль вэ?",
    "codeSnippet": null,
    "options": [
      "GET",
      "POST",
      "DELETE",
      "HEAD"
    ],
    "correctAnswer": "POST",
    "explanation": "POST нь серверт шинэ нөөц үүсгэх хүсэлт илгээхэд ашиглагддаг.",
    "xpReward": 10
  },
  {
    "id": "Q13",
    "unitId": "UN02",
    "type": "MULTIPLE_CHOICE",
    "questionText": "HTTP 404 статус код юуг илэрхийлэх вэ?",
    "codeSnippet": null,
    "options": [
      "Амжилттай",
      "Хүсэлт буруу хэлбэртэй",
      "Нөөц олдсонгүй",
      "Серверийн дотоод алдаа"
    ],
    "correctAnswer": "Нөөц олдсонгүй",
    "explanation": "404 Not Found — хүссэн хаягт нөөц байхгүй. 400 буруу хүсэлт, 500 серверийн алдаа.",
    "xpReward": 10
  },
  {
    "id": "Q14",
    "unitId": "UN02",
    "type": "TRUE_FALSE",
    "questionText": "HTTPS нь HTTP-ийн өгөгдлийг TLS ашиглан шифрлэж дамжуулдаг.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Үнэн",
    "explanation": "HTTPS = HTTP + TLS: дамжуулж буй өгөгдлийг шифрлэж, серверийн гэрчилгээг шалгадаг.",
    "xpReward": 10
  },
  {
    "id": "Q15",
    "unitId": "UN03",
    "type": "TRUE_FALSE",
    "questionText": "REST API-д сервер нь хүсэлт бүрийн хооронд клиентийн төлөвийг заавал санаж байх ёстой.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Худал",
    "explanation": "REST нь stateless: хүсэлт бүр өөрт хэрэгтэй мэдээллийг (жишээ нь token) өөрөө агуулна.",
    "xpReward": 10
  },
  {
    "id": "Q16",
    "unitId": "UN03",
    "type": "CODE_OUTPUT",
    "questionText": "Доорх кодын гаралт юу вэ?",
    "codeSnippet": "const res = { status: 201 };\nconsole.log(res.status >= 200 && res.status < 300 ? 'OK' : 'ERROR');",
    "options": [
      "OK",
      "ERROR",
      "201",
      "undefined"
    ],
    "correctAnswer": "OK",
    "explanation": "201 нь 200–299 хооронд байгаа тул амжилттай хариу (OK) гэж үзнэ.",
    "xpReward": 10
  },
  {
    "id": "Q17",
    "unitId": "UN03",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Клиент-сервер загварт харилцааг (хүсэлтийг) хэн эхлүүлдэг вэ?",
    "codeSnippet": null,
    "options": [
      "Сервер",
      "Клиент",
      "Өгөгдлийн сан",
      "Router"
    ],
    "correctAnswer": "Клиент",
    "explanation": "Клиент хүсэлт (request) илгээж, сервер түүнд хариу (response) өгдөг.",
    "xpReward": 10
  },
  {
    "id": "Q18",
    "unitId": "UN07",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Процесс ба thread-ийн талаар зөв өгүүлбэр аль вэ?",
    "codeSnippet": null,
    "options": [
      "Нэг процессын thread-үүд санах ойгоо хуваалцдаг",
      "Процесс бүр зөвхөн нэг thread-тэй байна",
      "Thread бүр өөрийн тусдаа санах ойн орон зайтай",
      "Процесс CPU ашигладаггүй"
    ],
    "correctAnswer": "Нэг процессын thread-үүд санах ойгоо хуваалцдаг",
    "explanation": "Thread-үүд нэг процессын хаягийн орон зай, нөөцийг хуваалцана; процессууд хоорондоо тусгаарлагдсан.",
    "xpReward": 10
  },
  {
    "id": "Q19",
    "unitId": "UN07",
    "type": "TRUE_FALSE",
    "questionText": "Round Robin хуваарилалтад процесс бүр ээлжлэн тогтмол хугацааны (time quantum) CPU авдаг.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Үнэн",
    "explanation": "Round Robin нь процесс бүрт ижил time quantum өгч, дуусаагүй бол дарааллын төгсгөлд оруулдаг.",
    "xpReward": 10
  },
  {
    "id": "Q20",
    "unitId": "UN07",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Хоёр процесс бие биенийхээ эзэмшиж буй нөөцийг хүлээж мөнхөд түгжигдэхийг юу гэдэг вэ?",
    "codeSnippet": null,
    "options": [
      "Deadlock",
      "Starvation",
      "Context switch",
      "Paging"
    ],
    "correctAnswer": "Deadlock",
    "explanation": "Deadlock — процессууд бие биенийхээ нөөцийг хүлээж аль нь ч урагшилж чадахгүй болох байдал.",
    "xpReward": 10
  },
  {
    "id": "Q21",
    "unitId": "UN08",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Paging аргад физик санах ойг ижил хэмжээтэй хэсгүүдэд хуваадаг. Эдгээрийг юу гэдэг вэ?",
    "codeSnippet": null,
    "options": [
      "Frame",
      "Segment",
      "Page table",
      "Cache"
    ],
    "correctAnswer": "Frame",
    "explanation": "Логик санах ой page-үүдэд, физик санах ой ижил хэмжээтэй frame-үүдэд хуваагдана.",
    "xpReward": 10
  },
  {
    "id": "Q22",
    "unitId": "UN08",
    "type": "TRUE_FALSE",
    "questionText": "Virtual memory нь программд физик санах ойгоос том хаягийн орон зай ашиглах боломж олгодог.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Үнэн",
    "explanation": "Ашиглагдахгүй хэсгийг диск рүү түр гаргаж (swap) физик RAM-аас том орон зай үүсгэдэг.",
    "xpReward": 10
  },
  {
    "id": "Q23",
    "unitId": "UN08",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Программд хэрэгтэй page санах ойд (RAM) байхгүй үед үүсэх үзэгдэл аль вэ?",
    "codeSnippet": null,
    "options": [
      "Page fault",
      "Deadlock",
      "Stack overflow",
      "Race condition"
    ],
    "correctAnswer": "Page fault",
    "explanation": "Page fault үед OS тухайн page-ийг дискнээс RAM руу ачаалдаг.",
    "xpReward": 10
  },
  {
    "id": "Q24",
    "unitId": "UN09",
    "type": "CODE_OUTPUT",
    "questionText": "students хүснэгтийн gpa баганад 3.2, 3.8, 3.6, 2.9 утгууд байгаа. Доорх query юу буцаах вэ?",
    "codeSnippet": "SELECT COUNT(*) FROM students WHERE gpa > 3.5;",
    "options": [
      "1",
      "2",
      "3",
      "4"
    ],
    "correctAnswer": "2",
    "explanation": "3.5-аас их нь зөвхөн 3.8 ба 3.6 — нийт 2 мөр.",
    "xpReward": 10
  },
  {
    "id": "Q25",
    "unitId": "UN09",
    "type": "MULTIPLE_CHOICE",
    "questionText": "Хүснэгтийн мөр бүрийг давхардалгүй ялгах баганыг юу гэдэг вэ?",
    "codeSnippet": null,
    "options": [
      "Primary key",
      "Foreign key",
      "Index",
      "View"
    ],
    "correctAnswer": "Primary key",
    "explanation": "Primary key нь мөр бүрийг өвөрмөцөөр тодорхойлно; foreign key өөр хүснэгтийн primary key-г заадаг.",
    "xpReward": 10
  },
  {
    "id": "Q26",
    "unitId": "UN09",
    "type": "TRUE_FALSE",
    "questionText": "WHERE нөхцөлгүй DELETE FROM students; команд хүснэгтийн бүх мөрийг устгана.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Үнэн",
    "explanation": "WHERE байхгүй бол DELETE бүх мөрт үйлчилнэ — тиймээс маш болгоомжтой ашиглана.",
    "xpReward": 10
  },
  {
    "id": "Q27",
    "unitId": "UN10",
    "type": "MULTIPLE_CHOICE",
    "questionText": "MongoDB өгөгдлийг ямар хэлбэрээр хадгалдаг вэ?",
    "codeSnippet": null,
    "options": [
      "Хүснэгт ба мөр",
      "BSON document (JSON төстэй)",
      "XML файл",
      "CSV файл"
    ],
    "correctAnswer": "BSON document (JSON төстэй)",
    "explanation": "MongoDB нь document-д суурилсан бөгөөд document-уудыг BSON (binary JSON) хэлбэрээр хадгална.",
    "xpReward": 10
  },
  {
    "id": "Q28",
    "unitId": "UN10",
    "type": "CODE_OUTPUT",
    "questionText": "users collection анх хоосон байсан. Доорх командуудын дараа сүүлийн мөр юу буцаах вэ?",
    "codeSnippet": "db.users.insertMany([{ name: \"Анужин\" }, { name: \"Саруул\" }]);\ndb.users.countDocuments();",
    "options": [
      "0",
      "1",
      "2",
      "Алдаа"
    ],
    "correctAnswer": "2",
    "explanation": "insertMany 2 document нэмсэн тул countDocuments() 2 буцаана.",
    "xpReward": 10
  },
  {
    "id": "Q29",
    "unitId": "UN10",
    "type": "TRUE_FALSE",
    "questionText": "MongoDB-д нэг collection доторх document бүр яг ижил талбаруудтай байх ёстой.",
    "codeSnippet": null,
    "options": [
      "Үнэн",
      "Худал"
    ],
    "correctAnswer": "Худал",
    "explanation": "MongoDB нь уян хатан schema-тай: нэг collection-д өөр өөр бүтэцтэй document байж болно.",
    "xpReward": 10
  }
];
