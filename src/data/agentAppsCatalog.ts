export type AgentAppGroup = 'dlc_agents' | 'dlc_interface' | 'black_chrome';

export interface AgentAppCatalogEntry {
  id: string;
  nameRu: string;
  nameEn: string;
  developerRu?: string;
  developerEn?: string;
  sourceRu: string;
  sourceEn: string;
  group: AgentAppGroup;
  costEb: number;
  billingPeriod?: 'monthly';
  priceCategoryRu: string;
  priceCategoryEn: string;
  isPreinstalled?: boolean;
  externalOnly?: boolean;
  actionKind?: 'hustool' | 'encourager';
  summaryRu: string;
  summaryEn: string;
  descriptionRu: string;
  descriptionEn: string;
  sourceUrl: string;
}

export const AGENT_APP_GROUPS: { id: AgentAppGroup; ru: string; en: string }[] = [
  { id: 'dlc_agents', ru: 'DLC «Все об агентах»', en: 'DLC: All About Agents' },
  { id: 'dlc_interface', ru: 'Другие DLC (Interface Kr45n1y)', en: 'Other Interface DLCs' },
  { id: 'black_chrome', ru: 'Чёрный Хром и Ночной рынок', en: 'Black Chrome & Night Market' },
];

/**
 * Agent applications catalog.
 * Russian names, developers, prices, and descriptions follow the translation in
 * "Интерфейс Kr45n1y v2.0" (DLC "Все об агентах" pp. 135-138, "Затихая" pp. 68-69,
 * "Мешая напитки - верши судьбы" p. 270, and "Каталог Ночного Рынка" p. 353).
 * IDs align 1-to-1 with GEAR_CATALOG (section: 'software') so purchases from the
 * DataPool shop and gear catalog appear seamlessly in the Agent Apps subsection.
 */
export const AGENT_APPS_CATALOG: AgentAppCatalogEntry[] = [
  // === DLC «Все об агентах» (Interface Kr45n1y v2.0, стр. 135–138) ===
  {
    id: 'gear-catalog-43ca0f3e958170c1',
    nameRu: 'Сразу Спроси Сашу',
    nameEn: 'Just Ask Sasha',
    developerRu: 'Ziggurat',
    developerEn: 'Ziggurat',
    sourceRu: 'Все об агентах (стр. 135)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 0,
    priceCategoryRu: 'Бесплатно',
    priceCategoryEn: 'Free',
    isPreinstalled: true,
    summaryRu: 'Поиск и отображение данных из CitiNet; связывается с САИИ Агента.',
    summaryEn: 'Search and display CitiNet data; links directly to the Agent SAAI.',
    descriptionRu:
      'От Ziggurat. Самый популярный поисковик. «Сразу Спроси Сашу» устанавливается при первом подключении к CitiNet. Движок САИИ Агента напрямую подключается к «Сразу Спроси Сашу», чтобы составлять свои отчёты и искать информацию.\n\nПриложение. Позволяет пользователю искать и отображать данные из CitiNet.',
    descriptionEn:
      'By Ziggurat. The most popular search engine, installed upon first connecting to CitiNet. An Agent’s SAAI hooks directly into Just Ask Sasha to compile reports and look up information.\n\nApp. Allows the user to search and display data from CitiNet.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-free',
  },
  {
    id: 'gear-catalog-b64dcf23ad8ee32d',
    nameRu: 'Вавилон Чат',
    nameEn: 'BabelChat',
    developerRu: 'Ziggurat',
    developerEn: 'Ziggurat',
    sourceRu: 'Все об агентах (стр. 135)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 0,
    priceCategoryRu: 'Бесплатно',
    priceCategoryEn: 'Free',
    isPreinstalled: true,
    summaryRu: 'Предустановленный мессенджер: текстовые сообщения и видеочаты.',
    summaryEn: 'Preinstalled messenger for text messaging and video chats.',
    descriptionRu:
      'От Ziggurat. Самый популярный мессенджер, предустановленный на все Агенты. Можно тратить деньги на дополнительные темы, эмоции и эффекты камеры.\n\nПриложение. Позволяет отправлять текстовые сообщения и вести видеочаты.',
    descriptionEn:
      'By Ziggurat. The most popular messaging app, preinstalled on all Agents. Users can buy extra themes, emotes, and camera effects.\n\nApp. Allows sending text messages and video chatting.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-free',
  },
  {
    id: 'gear-catalog-6ced66217aa36ea7',
    nameRu: 'Garden',
    nameEn: 'Garden',
    developerRu: 'Ziggurat',
    developerEn: 'Ziggurat',
    sourceRu: 'Все об агентах (стр. 136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 0,
    priceCategoryRu: 'Бесплатно',
    priceCategoryEn: 'Free',
    isPreinstalled: true,
    summaryRu: 'Доступ к Garden в Дата Пуле: просмотр, комментарии и публикации.',
    summaryEn: 'Access Garden in the Data Pool to browse, comment, and post content.',
    descriptionRu:
      'От Ziggurat. Самое популярное приложение Ziggurat после «Сразу Спроси Сашу». Garden позволяет пользователям просматривать и делиться контентом через Дата Пул. Почти у каждого, кто хочет социальной видимости, есть личный Garden Patch, и большинство жителей Найт-Сити используют Garden, чтобы быть в курсе событий и тенденций.\n\nПриложение. Предоставляет доступ к содержимому Garden. Зарегистрированные пользователи могут комментировать, публиковать и редактировать контент.',
    descriptionEn:
      'By Ziggurat. Ziggurat’s most popular app after Just Ask Sasha. Lets users view and share content across the Data Pool.\n\nApp. Grants access to Garden content. Registered users can comment, publish, and edit posts.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-free',
  },
  {
    id: 'gear-catalog-a034dcac4542a3f1',
    nameRu: 'Z-Почта',
    nameEn: 'ZMail',
    developerRu: 'Ziggurat',
    developerEn: 'Ziggurat',
    sourceRu: 'Все об агентах (стр. 137)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 0,
    priceCategoryRu: 'Бесплатно',
    priceCategoryEn: 'Free',
    isPreinstalled: true,
    summaryRu: 'Отправка, получение, чтение и организация электронной почты и вложений.',
    summaryEn: 'Send, receive, read, and organize email and file attachments.',
    descriptionRu:
      'От Ziggurat. Приложение для управления электронной почтой. Имеет достойные возможности и (вероятно) не подвергается удалённому мониторингу.\n\nПриложение. Позволяет Агенту отправлять, получать, читать и организовывать электронную почту и вложенные файлы.',
    descriptionEn:
      'By Ziggurat. An email client with solid features that is (probably) not remotely monitored.\n\nApp. Allows the Agent to send, receive, read, and organize email and attachments.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-free',
  },
  {
    id: 'gear-catalog-20ecc3f867f7d93c',
    nameRu: 'КиньМне!',
    nameEn: 'SendMe!',
    developerRu: 'Eurobank',
    developerEn: 'Eurobank',
    sourceRu: 'Все об агентах (стр. 135)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 10,
    priceCategoryRu: 'Недёшево',
    priceCategoryEn: 'Cheap',
    summaryRu: 'Денежные переводы в пункт оплаты или между двумя Агентами в одно касание.',
    summaryEn: 'One-tap money transfers to a payment terminal or another Agent.',
    descriptionRu:
      'От Eurobank. Всё ещё платишь за вещи настоящими купюрами? «КиньМне!» доступен во всех магазинах Oasis. Достань Агент, договорись о сумме, а затем переведи деньги одним касанием!\n\nПриложение. «КиньМне!» осуществляет денежные переводы либо в пункт оплаты, либо между двумя Агентами с установленным приложением.',
    descriptionEn:
      'By Eurobank. Still paying with physical bills? Available at every Oasis store—agree on the amount and transfer funds with a single tap.\n\nApp. Transfers money to a point of sale or between two Agents running the app.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-10eb',
  },
  {
    id: 'gear-catalog-d30465e55c49a42a',
    nameRu: 'Больше САИИ',
    nameEn: 'MoarSAAI',
    developerRu: 'Ziggurat',
    developerEn: 'Ziggurat',
    sourceRu: 'Все об агентах (стр. 135–136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 100,
    priceCategoryRu: 'Премиум',
    priceCategoryEn: 'Premium',
    summaryRu: '+3 к броскам «Поиск информации» вместо +2 (шлёт отчёты в Ziggurat).',
    summaryEn: '+3 to Library Search checks instead of +2 (reports usage to Ziggurat).',
    descriptionRu:
      'От Ziggurat. Эта надстройка улучшает САИИ, повышая качество результатов и скорость. Она также отслеживает использование Агента и незаметно отправляет о тебе отчёты в Ziggurat.\n\nПриложение. Пока она установлена, твой Агент даёт тебе +3 к броскам на Поиск Информации вместо +2.',
    descriptionEn:
      'By Ziggurat. Enhances your Agent’s SAAI for faster, sharper results while quietly tracking usage and reporting back to Ziggurat.\n\nApp. While installed, your Agent grants +3 to Library Search checks instead of +2.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-100eb',
  },
  {
    id: 'gear-catalog-d7f1d6d13f8335d5',
    nameRu: 'Вдохновитель',
    nameEn: 'Encourager',
    developerRu: 'No/Brainer (Gunmart)',
    developerEn: 'No/Brainer (Gunmart)',
    sourceRu: 'Все об агентах (стр. 136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 50,
    billingPeriod: 'monthly',
    priceCategoryRu: 'Дорого / мес.',
    priceCategoryEn: 'Costly / mo.',
    actionKind: 'encourager',
    summaryRu: 'Подписка. Час перед терапией → 1d10: чёт −1 день, нечёт +1 день.',
    summaryEn: 'Subscription. 1 hr before therapy → 1d10: even −1 day, odd +1 day.',
    descriptionRu:
      'От No/Brainer (подразделение Gunmart). Это терапевтическое приложение на базе САИИ, работающее лучше любого специалиста по утверждениям разработчиков. «Вдохновитель» обеспечивает простую разговорную терапию, но не может назначать лекарства от Biotechnica или проводить операции с брейндансами, которые делают терапию такой эффективной. Его соглашение крайне сомнительно и не имеет раздела о конфиденциальности данных пользователя.\n\nПриложение. Если пользователь проводит за приложением не менее часа за неделю до терапии (см. CP:R стр. 229), брось 1d10. При чётном результате пользователь завершает терапию на день раньше, из-за более ясного понимания своего психического здоровья. При нечётном терапия требует дополнительный день, поскольку «понимание» препятствует прогрессу.',
    descriptionEn:
      'By No/Brainer (a Gunmart division). A dubious SAAI talk-therapy app with no privacy policy.\n\nApp. If used for at least 1 hour in the week before Therapy (CP:R p. 229), roll 1d10. Even: therapy finishes 1 day early. Odd: therapy takes 1 extra day.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-50eb',
  },
  {
    id: 'gear-catalog-5ca02859811b36fb',
    nameRu: 'Эльф-Трекер Elflines Online',
    nameEn: 'Elflines Online Elf-Tracker',
    developerRu: 'Segaotari',
    developerEn: 'Segaotari',
    sourceRu: 'Все об агентах (стр. 136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 50,
    priceCategoryRu: 'Недёшево',
    priceCategoryEn: 'Costly',
    summaryRu: 'Ассистент Elflines Online: статус эльфа, рейды, торговля, чат и PK.',
    summaryEn: 'Elflines Online companion for elf status, raids, trading, and chat.',
    descriptionRu:
      'От Segaotari. Задроты подключают свой аккаунт к приложению, чтобы мониторить состояние своего эльфа, организовывать рейды, торговать, следить за чатом и выслеживать PK (ради мести, естественно).\n\nПриложение. Ассистент для игры в Elflines Online. Подключается к учётной записи Elflines Online пользователя для доступа к данным и чату.',
    descriptionEn:
      'By Segaotari. Hardcore players link their ELO account to track their elf’s status, organize raids, trade, chat, and hunt PKs.\n\nApp. Companion app for Elflines Online.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-50eb',
  },
  {
    id: 'gear-catalog-2d5e979575b2a8e8',
    nameRu: 'HusTool',
    nameEn: 'HusTool',
    developerRu: 'No/Brainer (Gunmart)',
    developerEn: 'No/Brainer (Gunmart)',
    sourceRu: 'Все об агентах (стр. 136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 20,
    priceCategoryRu: 'Повседневно',
    priceCategoryEn: 'Everyday',
    actionKind: 'hustool',
    summaryRu: 'Поручения по 30 мин + дорога за 10 eb. 1d10: 1 — провал, 10 — неприятности.',
    summaryEn: '30 min + travel odd jobs for 10 eb. 1d10: 1 fail (0 eb), 10 trouble.',
    descriptionRu:
      'От No/Brainer (подразделение Gunmart). Абсолютно всем нужны дополнительные деньги. HusTool позволяет тебе выполнять случайные работы, когда у тебя есть свободный час. Просто нажми большую кнопку ЗАПЛАТИ МНЕ, чтобы получить поручение: доставить еду на вынос, перетащить диван по лестнице, подвезти кого-нибудь или доставить что-либо (если есть машина).\n\nПриложение. Каждое поручение занимает полчаса плюс время на дорогу и оплачивается в 10 eb. Брось 1d10. Если выпала 1, задание провалено (клиента нет на месте, ресторан закрыт и т. д.), пользователь тратит время, но не получает денег. При 10 пользователь заканчивает задание, но сталкивается с неприятностями (см. таблицу «Встречи в Найт-Сити», CP:R стр. 417). Лёгкие деньги!',
    descriptionEn:
      'By No/Brainer (Gunmart). Pick up random gig work whenever you have a spare hour by hitting the big PAY ME button.\n\nApp. Each gig takes 30 min plus travel and pays 10 eb. Roll 1d10: on 1 the gig fails (0 eb); on 10 it pays out but you run into trouble (Night City Encounters, CP:R p. 417).',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-20eb',
  },
  {
    id: 'gear-catalog-dc7376186f783af6',
    nameRu: 'Шевелись, Плотва!',
    nameEn: 'Roach Race!',
    developerRu: 'CDP S.A.',
    developerEn: 'CDP S.A.',
    sourceRu: 'Все об агентах (стр. 136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 20,
    priceCategoryRu: 'Повседневно',
    priceCategoryEn: 'Everyday',
    summaryRu: 'Пиксель-арт сайдскроллинговая аркада про цифровую лошадь из Польши.',
    summaryEn: 'Side-scrolling pixel-art arcade horse game from Poland.',
    descriptionRu:
      'От CDP S.A. Сайдскроллинговый аркадный хит переходит на твой Агент! Играй за глючную цифровую лошадь, которая мчится по фантастическим пейзажам, убегая от своего беловолосого наездника, уклоняясь от монстров, перепрыгивая препятствия и поедая морковку. Игроки могут доплатить за различные скины для главного героя, в том числе за уморительное чучело единорога.\n\nПриложение. Пиксель-арт видеоигра из Польши.',
    descriptionEn:
      'By CDP S.A. Play as a glitchy digital horse racing across fantasy landscapes, dodging monsters and eating carrots.\n\nApp. Pixel-art arcade video game from Poland.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-20eb',
  },
  {
    id: 'gear-catalog-e63886a96570c4a7',
    nameRu: 'Охранный Бокс',
    nameEn: 'GuardBox',
    developerRu: 'No/Brainer (Gunmart)',
    developerEn: 'No/Brainer (Gunmart)',
    sourceRu: 'Все об агентах (стр. 136)',
    sourceEn: 'All About Agents',
    group: 'dlc_agents',
    costEb: 50,
    priceCategoryRu: 'Дорогое',
    priceCategoryEn: 'Costly',
    externalOnly: true,
    summaryRu: 'Охрана комнаты до 20×20 м (Скрытность СЛ13). Только для внешних Агентов.',
    summaryEn: 'Guards up to 20×20 m room (Stealth DV13). External Agents only.',
    descriptionRu:
      'От No/Brainer (подразделение Gunmart). «Охранный Бокс» использует существующие датчики твоего Агента, чтобы недорого обезопасить любую комнату, в которой Агент находится в данный момент. Его легко обойти, но это лучше, чем ничего.\n\nПриложение. Когда пользователь устанавливает Агент в центре комнаты и активирует «Охранный Бокс», он тратит 5 минут на оценку помещения, размер которого не должен превышать 20 м на 20 м (10 на 10 квадратов). После этого, пока Агент не перемещается, любой громкий шум, вспышка яркого света или движение людей, которых не было в помещении во время оценки, вызывают громкий звуковой сигнал. «Охранный Бокс» не работает с внутренними агентами. Злоумышленники, успешно прошедшие проверку на Скрытность СЛ13, не вызывают тревогу.',
    descriptionEn:
      'By No/Brainer (Gunmart). Turns an external Agent into a budget room alarm.\n\nApp. Place in the center of a room up to 20×20 m (10×10 squares) for 5 minutes to calibrate. Loud noise, bright flashes, or new movement triggers an alarm unless intruders pass DV13 Stealth. Does not work on Internal Agents.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-50eb',
  },

  // === Другие DLC из книги «Интерфейс Kr45n1y v2.0» ===
  {
    id: 'gear-catalog-1a1c13fbbb1e9027',
    nameRu: 'Сканер отпечатков ладони',
    nameEn: 'Handprint Scanner',
    sourceRu: 'Затихая (стр. 68)',
    sourceEn: 'Going Quiet',
    group: 'dlc_interface',
    costEb: 20,
    priceCategoryRu: 'Повседневно',
    priceCategoryEn: 'Everyday',
    summaryRu: 'Запись ладони: 3 раунда вблизи (Драка СЛ13) или следы (Криминалистика СЛ13).',
    summaryEn: 'Scan palm in melee (3 rounds, DV13 Brawling) or surfaces (DV13 Criminology).',
    descriptionRu:
      'Чтобы создать перчатку с отпечатком, тебе нужен образец ладони нужного человека. С твоим Агентом — это проще простого. Можно отсканировать саму руку или обработать оставленные отпечатки мелкодисперсным порошком на гладкой поверхности и считать их оттуда.\n\nПриложение. Чтобы записать отпечаток непосредственно с руки, пользователь должен находиться в ближней дистанции и тратить всё действие только на сканирование ладони (со стороны пальцев) в течение 9 секунд (3 раунда, необязательно подряд). Сканирование в течение раунда требует успешной проверки Драки СЛ13 (автоматически, если цель без сознания, связана или не может двигаться). Также можно сканировать отпечатки с гладких поверхностей (1 полный отпечаток или не менее 5 фрагментов), проходя проверку Криминалистики СЛ13 для каждого сканирования.',
    descriptionEn:
      'Records a target’s handprint for crafting a Handprint Glove.\n\nApp. Scan an open palm in melee range for 3 rounds (DV13 Brawling per round; auto if immobilized), or lift 1 full print / 5 partial prints from smooth surfaces (DV13 Criminology each).',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-20eb',
  },
  {
    id: 'gear-catalog-bbefc06d95c2f05d',
    nameRu: 'Ретинальный сканер',
    nameEn: 'Retinal Scanner',
    sourceRu: 'Затихая (стр. 69)',
    sourceEn: 'Going Quiet',
    group: 'dlc_interface',
    costEb: 50,
    priceCategoryRu: 'Дорого',
    priceCategoryEn: 'Costly',
    summaryRu: 'Запись сетчатки: 5 раундов вблизи (Драка СЛ13). Внутр. Агент требует MicroVideo.',
    summaryEn: 'Scan open eye in melee for 5 rounds (DV13 Brawling). Internal needs MicroVideo.',
    descriptionRu:
      'Разумеется, чтобы создать ретинальную линзу, тебе сначала нужен образец сетчатки. Раньше для этого требовалось дорогое специализированное устройство, а теперь — всего лишь приложение и Агент.\n\nПриложение. Чтобы записать ретинальный узор, пользователь должен находиться в ближней дистанции и тратить всё действие только на сканирование открытого глаза цели в течение 15 секунд (5 раундов, необязательно подряд). Сканирование в течение одного раунда считается действием и требует успешной проверки Драки СЛ13 (автоматически, если цель без сознания, связана или не может двигаться). Пользователи со встроенными Агентами могут записывать ретинальные узоры напрямую, если у них также установлена MicroVideo в киберглаз или умные очки.',
    descriptionEn:
      'Captures a retinal pattern for crafting a Retinal Lens.\n\nApp. Scan an open eye in melee range for 5 rounds (15 sec, DV13 Brawling per round; auto if immobilized). Internal Agent users need MicroVideo in a cyberoptic or smart glasses.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-50eb',
  },
  {
    id: 'gear-catalog-80b34605c8a0e0ef',
    nameRu: 'Сияющий Палец',
    nameEn: 'Shining Finger',
    sourceRu: 'Мешая напитки – верши судьбы (стр. 270)',
    sourceEn: 'Mixing Drinks – Changing Lives',
    group: 'dlc_interface',
    costEb: 50,
    billingPeriod: 'monthly',
    priceCategoryRu: 'Дорого / мес.',
    priceCategoryEn: 'Costly / mo.',
    summaryRu: 'Подписка. Порно-приложение с поддержкой очков виртуальности и гаджетов.',
    summaryEn: 'Subscription. Adult entertainment app with Virtuality and device pairing.',
    descriptionRu:
      'Зачем рисковать потенциальным разочарованием от секса в реальном мире, когда ты можешь заплатить нам за лучшее порно в Дата Пуле, идеально подобранное под твои точные предпочтения. Просматривай наше множество предложений по старинке, на плоском экране, или проецируй его прямо на очки виртуальности, чтобы взаимодействовать с виртуальными аватарами твоих любимых звёзд! «Сияющий Палец» даже подключается к твоему Мр. Перчику, Полуночнице или секс-игрушке по выбору.\n\nПриложение. Это порно-приложение. Используй своё воображение.',
    descriptionEn:
      'Curated adult media from the Data Pool, viewable on flatscreens or projected into Virtuality Goggles with smart device pairing.\n\nApp. Adult entertainment app. Use your imagination.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-50eb',
  },

  // === Чёрный Хром и Ночной рынок (указаны в Каталоге Ночного Рынка, стр. 353) ===
  {
    id: 'gear-catalog-c394c225030fb29f',
    nameRu: 'Городская База Данных Ziggurat',
    nameEn: 'Ziggurat City Database',
    developerRu: 'Ziggurat',
    developerEn: 'Ziggurat',
    sourceRu: 'Чёрный Хром (ЧХ:14)',
    sourceEn: 'Black Chrome (p. 14)',
    group: 'black_chrome',
    costEb: 100,
    priceCategoryRu: 'Премиум',
    priceCategoryEn: 'Premium',
    summaryRu: '+1 ко всем проверкам «Знания района» для выбранного города.',
    summaryEn: '+1 to all Local Expert checks for neighborhoods in that city.',
    descriptionRu:
      'От Ziggurat. Приложение-справочник по районам и общинам конкретного города.\n\nПриложение. Владение Городской Базой Данных для определённого города даёт пользователю бонус +1 ко всем проверкам навыка «Знание района / местности», связанным с общинами и районами, составляющими этот город.',
    descriptionEn:
      'By Ziggurat. Comprehensive local directory for a city.\n\nApp. Grants +1 to all Local Expert checks regarding communities and districts within the purchased city.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-100eb',
  },
  {
    id: 'gear-catalog-cf5a6c81ed856b59',
    nameRu: '4Tify',
    nameEn: '4Tify',
    developerRu: 'SecSystems',
    developerEn: 'SecSystems',
    sourceRu: 'Чёрный Хром (ЧХ:13)',
    sourceEn: 'Black Chrome (p. 13)',
    group: 'black_chrome',
    costEb: 100,
    priceCategoryRu: 'Премиум',
    priceCategoryEn: 'Premium',
    summaryRu: '5 мин сканирования укрытия в 1 м → +1d6 к следующему урону по нему.',
    summaryEn: 'Scan cover within 1 m for 5 min → +1d6 to next damage dealt to it.',
    descriptionRu:
      'От SecSystems. 4Tify превращает твой Агент в сканер для определения самых слабых мест в дверях, стенах и окнах.\n\nПриложение. Бесполезно по прямому назначению, но если пользователь потратит 5 минут на сканирование участка укрытия в пределах 1 м, он получит +1d6 к следующему урону, нанесённому по этому укрытию с использованием полученной информации.',
    descriptionEn:
      'By SecSystems. Marketed as a home-fortification scanner, actually great at finding weak points.\n\nApp. Spend 5 minutes within 1 m scanning cover to gain +1d6 to the next damage dealt to that cover.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-100eb',
  },
  {
    id: 'gear-catalog-6ed3ba040318bd14',
    nameRu: 'База Данных Преступлений NCPD',
    nameEn: 'NCPD Crime Database',
    developerRu: 'NCPD',
    developerEn: 'NCPD',
    sourceRu: 'Чёрный Хром (ЧХ:13)',
    sourceEn: 'Black Chrome (p. 13)',
    group: 'black_chrome',
    costEb: 500,
    priceCategoryRu: 'Дорогое',
    priceCategoryEn: 'Expensive',
    summaryRu: 'Проверка фото на розыск, награды и судимости (1 час, нужен CitiNet).',
    summaryEn: 'Check photos for warrants, bounties, and records (1 hr, CitiNet required).',
    descriptionRu:
      'От NCPD. Связывает камеру твоего Агента с публичными городскими записями о преступлениях: загрузи цифровое фото, чтобы узнать, разыскивается ли человек, назначена ли за него награда и есть ли судимость. NCPD получает полный доступ к фотографии и метаданным.\n\nПриложение. Требуется доступ к Городской Сети Найт-Сити. Приложению требуется 1 час для получения результатов.',
    descriptionEn:
      'By NCPD. Upload photos to check public records for warrants, bounties, and convictions. NCPD receives the photo and all metadata.\n\nApp. Requires Night City CitiNet access. Results take 1 hour.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-500eb',
  },
  {
    id: 'gear-catalog-27af22a9b0162371',
    nameRu: 'Медсканер Trauma Team',
    nameEn: 'Trauma Team MedScan',
    developerRu: 'Trauma Team',
    developerEn: 'Trauma Team',
    sourceRu: 'Чёрный Хром (ЧХ:14)',
    sourceEn: 'Black Chrome (p. 14)',
    group: 'black_chrome',
    costEb: 20,
    priceCategoryRu: 'Повседневно',
    priceCategoryEn: 'Everyday',
    summaryRu: '100 eb/ч: +1 к Первой помощи/Хирургии; 500 eb/4ч: +1 к Медтех/Хирургии.',
    summaryEn: '100 eb/hr: +1 First Aid/Surgery; 500 eb/4hr: +1 MedTech/Surgery.',
    descriptionRu:
      'От Trauma Team. Сфотографируй травму, и тебя свяжут с удалённым специалистом Trauma Team для инструктажа.\n\nПриложение. Требуется доступ к Городской Сети. За 100 eb специалист остаётся на связи 1 час и даёт +1 к проверкам Первой помощи или Хирургии для стабилизации или быстрой помощи. За 500 eb — ведёт 4-часовое лечение, установку, бодискульпт или операцию (+1 к Медтехнологиям или Хирургии). Для корпоративных подписчиков Trauma Team консультации бесплатны.',
    descriptionEn:
      'By Trauma Team. Connects you to a remote Trauma Team specialist via CitiNet.\n\nApp. 100 eb/hr for +1 to First Aid or Surgery (stabilize/quick fix). 500 eb for a 4-hour procedure (+1 to Medical Tech or Surgery). Free consultations for Trauma Team Executive subscribers.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-20eb',
  },
  {
    id: 'gear-catalog-37e9accfba9b865c',
    nameRu: 'Цифровой Гладиатор',
    nameEn: 'Digital Gladiator',
    developerRu: 'Segaotari',
    developerEn: 'Segaotari',
    sourceRu: 'Чёрный Хром (ЧХ:12)',
    sourceEn: 'Black Chrome (p. 12)',
    group: 'black_chrome',
    costEb: 20,
    priceCategoryRu: 'Повседневно',
    priceCategoryEn: 'Everyday',
    summaryRu: 'Дуэль Соло 4 ранга между Агентами; Агент проигравшего сгорает.',
    summaryEn: 'Rank 4 Solo duel between linked Agents; loser’s Agent fries.',
    descriptionRu:
      'От Segaotari. Связывает два Агента для смертельной схватки на виртуальной арене. Приз? Агент победителя цел, а Агент проигравшего получает скачок напряжения и сгорает.\n\nПриложение. Игроки создают Цифрового Гладиатора (Соло 4 ранга по методу «Полный пакет», 62 очка статов, 86 очков навыков, 2 550 eb без взрывчатки, Человечность > 0). Агент проигравшего уничтожается безвозвратно; если это был Внутренний Агент, владелец также получает критическую травму «Черепно-мозговая травма».',
    descriptionEn:
      'By Segaotari. Links two Agents for a virtual deathmatch between Rank 4 Solos.\n\nApp. Loser’s Agent is permanently fried. If played on an Internal Agent, the loser also suffers a Brain Injury Critical Injury.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-20eb',
  },
  {
    id: 'gear-catalog-ab37e3d4cc20f604',
    nameRu: 'CBK',
    nameEn: 'CBK',
    sourceRu: 'Ночной рынок',
    sourceEn: 'Night Market',
    group: 'black_chrome',
    costEb: 0,
    priceCategoryRu: 'Бесплатно',
    priceCategoryEn: 'Free',
    summaryRu: 'Компаньон Ночного рынка: список товаров, карта стендов и удалённый выкуп.',
    summaryEn: 'Night Market companion: live item listings, booth directions, and remote purchase.',
    descriptionRu:
      'CBK (произносится как «Си-Бук») — бесплатное приложение-компаньон Ночного рынка. За пределами Ночного рынка оно лишь ищет базу данных, но на самом рынке мгновенно показывает список доступных товаров, куда идти и позволяет забронировать или купить вещь, пока до неё не добрался кто-то другой.',
    descriptionEn:
      'Free Night Market companion app. While at a Night Market, lists available stock, booth locations, and lets you buy items remotely before someone else grabs them.',
    sourceUrl: 'https://alec-leon.github.io/data-pool/equipment/soft/#soft-catalog-free',
  },
];

export const AGENT_APPS_BY_ID = new Map(AGENT_APPS_CATALOG.map((app) => [app.id, app]));
export const AGENT_APP_IDS = new Set(AGENT_APPS_CATALOG.map((app) => app.id));
export const PREINSTALLED_AGENT_APPS = AGENT_APPS_CATALOG.filter((app) => app.isPreinstalled);

/** DLC "Все об агентах" (стр. 134–135) hacking DVs by Agent quality. */
export const AGENT_HACKING_DVS = {
  Poor: { remote: 17, physical: 15 },
  Standard: { remote: 21, physical: 17 },
  Excellent: { remote: 24, physical: 21 },
} as const;
