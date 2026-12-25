export type ProvinceSpecialty = {
  icon: string;
  name: string;
  kind: "美食" | "景观" | "文化" | "物产";
};

const SPECIALTIES: Record<string, ProvinceSpecialty[]> = {
  北京市: [
    { icon: "🦆", name: "北京烤鸭", kind: "美食" },
    { icon: "🏛️", name: "故宫", kind: "景观" },
    { icon: "京剧", name: "京剧", kind: "文化" },
  ],
  天津市: [
    { icon: "🍪", name: "狗不理", kind: "美食" },
    { icon: "🎡", name: "眼桥", kind: "景观" },
    { icon: "🎭", name: "曲艺", kind: "文化" },
  ],
  河北省: [
    { icon: "🥟", name: "驴肉火烧", kind: "美食" },
    { icon: "🏯", name: "山海关", kind: "景观" },
    { icon: "🍇", name: "昌黎葡萄", kind: "物产" },
  ],
  山西省: [
    { icon: "🍜", name: "刀削面", kind: "美食" },
    { icon: "🏯", name: "平遥古城", kind: "景观" },
    { icon: "醋", name: "老陈醋", kind: "物产" },
  ],
  内蒙古自治区: [
    { icon: "🥩", name: "手把肉", kind: "美食" },
    { icon: "🐎", name: "草原", kind: "景观" },
    { icon: "🥛", name: "奶食", kind: "物产" },
  ],
  辽宁省: [
    { icon: "🦀", name: "海鲜", kind: "美食" },
    { icon: "🏞️", name: "大连海滨", kind: "景观" },
    { icon: "🎭", name: "二人转", kind: "文化" },
  ],
  吉林省: [
    { icon: "🍲", name: "锅包肉", kind: "美食" },
    { icon: "🌲", name: "长白山", kind: "景观" },
    { icon: "ginseng", name: "人参", kind: "物产" },
  ],
  黑龙江省: [
    { icon: "🧊", name: "冰雪", kind: "景观" },
    { icon: "🥟", name: "红肠", kind: "美食" },
    { icon: "🌾", name: "大米", kind: "物产" },
  ],
  上海市: [
    { icon: "🦀", name: "小笼包", kind: "美食" },
    { icon: "🌃", name: "外滩", kind: "景观" },
    { icon: "🏙️", name: "魔都", kind: "文化" },
  ],
  江苏省: [
    { icon: "🦆", name: "盐水鸭", kind: "美食" },
    { icon: "🏞️", name: "苏州园林", kind: "景观" },
    { icon: "🧵", name: "丝绸", kind: "物产" },
  ],
  浙江省: [
    { icon: "🍵", name: "龙井茶", kind: "物产" },
    { icon: "🏞️", name: "西湖", kind: "景观" },
    { icon: "🍤", name: "海鲜", kind: "美食" },
  ],
  安徽省: [
    { icon: "🍗", name: "臭鳜鱼", kind: "美食" },
    { icon: "⛰️", name: "黄山", kind: "景观" },
    { icon: "🖋️", name: "徽墨", kind: "文化" },
  ],
  福建省: [
    { icon: "🍵", name: "大红袍", kind: "物产" },
    { icon: "🏝️", name: "鼓浪屿", kind: "景观" },
    { icon: "🍜", name: "佛跳墙", kind: "美食" },
  ],
  江西省: [
    { icon: "🌶️", name: "瓦罐汤", kind: "美食" },
    { icon: "⛰️", name: "庐山", kind: "景观" },
    { icon: "🏺", name: "景德镇", kind: "文化" },
  ],
  山东省: [
    { icon: "🥟", name: "鲁菜", kind: "美食" },
    { icon: "⛰️", name: "泰山", kind: "景观" },
    { icon: "🍺", name: "青岛啤酒", kind: "物产" },
  ],
  河南省: [
    { icon: "🍜", name: "胡辣汤", kind: "美食" },
    { icon: "🏯", name: "龙门石窟", kind: "景观" },
    { icon: "🎭", name: "豫剧", kind: "文化" },
  ],
  湖北省: [
    { icon: "🦆", name: "热干面", kind: "美食" },
    { icon: "🏯", name: "黄鹤楼", kind: "景观" },
    { icon: "🌸", name: "樱花", kind: "景观" },
  ],
  湖南省: [
    { icon: "🌶️", name: "湘菜", kind: "美食" },
    { icon: "🏞️", name: "张家界", kind: "景观" },
    { icon: "🎶", name: "花鼓戏", kind: "文化" },
  ],
  广东省: [
    { icon: "🥟", name: "早茶", kind: "美食" },
    { icon: "🏙️", name: "珠江", kind: "景观" },
    { icon: "🦁", name: "醒狮", kind: "文化" },
  ],
  广西壮族自治区: [
    { icon: "🍜", name: "螺蛳粉", kind: "美食" },
    { icon: "🏞️", name: "桂林山水", kind: "景观" },
    { icon: "🥭", name: "水果", kind: "物产" },
  ],
  海南省: [
    { icon: "🥥", name: "椰风", kind: "物产" },
    { icon: "🏖️", name: "天涯海角", kind: "景观" },
    { icon: "🦞", name: "海鲜", kind: "美食" },
  ],
  重庆市: [
    { icon: "🌶️", name: "火锅", kind: "美食" },
    { icon: "🌉", name: "洪崖洞", kind: "景观" },
    { icon: "🎤", name: "江湖", kind: "文化" },
  ],
  四川省: [
    { icon: "🐼", name: "大熊猫", kind: "物产" },
    { icon: "🌶️", name: "火锅", kind: "美食" },
    { icon: "🏯", name: "九寨沟", kind: "景观" },
  ],
  贵州省: [
    { icon: "🍶", name: "茅台", kind: "物产" },
    { icon: "🌶️", name: "酸汤鱼", kind: "美食" },
    { icon: "🏞️", name: "黄果树", kind: "景观" },
  ],
  云南省: [
    { icon: "🌸", name: "鲜花饼", kind: "美食" },
    { icon: "🏞️", name: "洱海", kind: "景观" },
    { icon: "🍄", name: "菌子", kind: "物产" },
  ],
  西藏自治区: [
    { icon: "🏔️", name: "雪山", kind: "景观" },
    { icon: "🛕", name: "布达拉宫", kind: "文化" },
    { icon: "🧈", name: "酥油茶", kind: "美食" },
  ],
  陕西省: [
    { icon: "🥖", name: "肉夹馍", kind: "美食" },
    { icon: "🗿", name: "兵马俑", kind: "文化" },
    { icon: "🍜", name: "油泼面", kind: "美食" },
  ],
  甘肃省: [
    { icon: "🍜", name: "兰州拉面", kind: "美食" },
    { icon: "🕌", name: "莫高窟", kind: "文化" },
    { icon: "🐪", name: "丝路", kind: "景观" },
  ],
  青海省: [
    { icon: "🏞️", name: "青海湖", kind: "景观" },
    { icon: "🐑", name: "牦牛", kind: "物产" },
    { icon: "🛕", name: "塔尔寺", kind: "文化" },
  ],
  宁夏回族自治区: [
    { icon: "🍇", name: "枸杞", kind: "物产" },
    { icon: "🍖", name: "手抓羊肉", kind: "美食" },
    { icon: "🏜️", name: "沙坡头", kind: "景观" },
  ],
  新疆维吾尔自治区: [
    { icon: "🍇", name: "葡萄", kind: "物产" },
    { icon: "🥙", name: "大盘鸡", kind: "美食" },
    { icon: "🏜️", name: "天山", kind: "景观" },
  ],
  台湾省: [
    { icon: "🧋", name: "珍珠奶茶", kind: "美食" },
    { icon: "⛰️", name: "阿里山", kind: "景观" },
    { icon: "🍍", name: "凤梨", kind: "物产" },
  ],
  香港特别行政区: [
    { icon: "🍮", name: "蛋挞", kind: "美食" },
    { icon: "🌃", name: "维港", kind: "景观" },
    { icon: "🛍️", name: "购物", kind: "文化" },
  ],
  澳门特别行政区: [
    { icon: "🥚", name: "蛋黄酥", kind: "美食" },
    { icon: "🏛️", name: "大三巴", kind: "景观" },
    { icon: "🎰", name: "娱乐", kind: "文化" },
  ],
};

// Fix a few awkward icons that aren't emoji
SPECIALTIES["山西省"][2] = { icon: "🍶", name: "老陈醋", kind: "物产" };
SPECIALTIES["吉林省"][2] = { icon: "🌿", name: "人参", kind: "物产" };
SPECIALTIES["北京市"][2] = { icon: "🎭", name: "京剧", kind: "文化" };

const FALLBACK: ProvinceSpecialty[] = [
  { icon: "🌸", name: "风土", kind: "文化" },
  { icon: "🍜", name: "地方菜", kind: "美食" },
  { icon: "🏞️", name: "山水", kind: "景观" },
];

export function getProvinceSpecialties(provinceName: string): ProvinceSpecialty[] {
  return SPECIALTIES[provinceName] ?? FALLBACK;
}
