import { makeChapter, g, ord, l, r } from '../helpers'

const c = { mode: 'noob' as const, ch: 1 }

export const noob1 = makeChapter(
  'noob', 1, '第 1 章：森林裡的擬態騷動',
  [
    '小八：「難道說…前面那塊會動的豆腐是擬態型？！大家拿好討伐棒，衝啊!!」',
    '吉伊：「嗚…咿…！為了報酬要加油…！」',
    '烏薩奇：「呀哈—！嗚啦！（從打招呼、家人與食物開始討伐！）」',
  ],
  { name: '奇美拉小隊', emoji: 'chimera_squad', taunt: '嘿嘿嘿！抓到了！把你們的英文碎片跟零食都交出來！', rage: '可惡！居然敢反抗？奇美拉小隊，圍上去！', defeat: '嗚哇——逃跑囉！報酬跟碎片還給你們啦！' },
  { name: '那孩子（愛心形態）', emoji: 'anoko_heart', taunt: '……變成這樣了……跟我一起待在這裡吧……', rage: '變成這樣了…不要啊…別想逃走！！', defeat: '……原來還有回去的路……謝謝你們阻止我……' },
  ['tofu', 'janken_rabbit', 'beetle', 'giftbox'],
  [
    // ---- ord ----
    ord(c, '我有一顆蛋。', 'I have an egg.', ['a', 'am'], '「我有」是 I have；蛋前面用 an。'),
    ord(c, '她是我的媽媽。', 'She is my mother.', ['are'], '她用 is，後面接 my mother。'),
    ord(c, '你想喝水嗎？', 'Do you want water?', ['does'], '問「你」要用 Do 開頭。'),
    ord(c, '我喜歡蘋果。', 'I like apples.', ['likes'], '主詞是 I，動詞 like 不加 s。'),
    ord(c, '他的名字是湯姆。', 'His name is Tom.', ['her'], '「他的」是 his。'),
    ord(c, '我們在家吃麵包。', 'We eat bread at home.', ['in'], '「在家」說 at home。'),
    ord(c, '你餓了嗎？', 'Are you hungry?', ['Is'], 'you 搭配 are，放在句首就變問句。'),
    ord(c, '米飯很好吃。', 'The rice is good.', ['are'], 'rice 是一個東西，用 is。'),
    // ---- g ----
    g(c, 'My mother ___ a teacher.', ['is', 'am', 'are', 'be'], 'is', 'My mother 是第三人稱單數（等同 she），be 動詞要搭配 is。', '我的媽媽是一位老師。'),
    g(c, 'I ___ hungry.', ['am', 'is', 'are', 'do'], 'am', '主詞是「我（I）」時，現在式的 be 動詞固定搭配 am。', '我很餓。'),
    g(c, 'They ___ my friends.', ['are', 'is', 'am', 'be'], 'are', '主詞 They（他們）是複數，be 動詞要搭配 are。', '他們是我的朋友。'),
    g(c, '___ you like tea?', ['Do', 'Does', 'Is', 'Are'], 'Do', '句中有一般動詞 like，且主詞是 you，形成問句要用助動詞 Do 放句首。', '你喜歡喝茶嗎？'),
    g(c, 'She ___ milk every day.', ['drinks', 'drink', 'drinking', 'to drink'], 'drinks', '主詞 She 是第三人稱單數，加上 every day 表示習慣，現在式動詞 drink 要加 s 變成 drinks。', '她每天都喝牛奶。'),
    g(c, 'I have ___ apple.', ['an', 'a', 'are', 'to'], 'an', 'apple 開頭發母音 /æ/，前面的不定冠詞要用 an 而非 a。', '我有一顆蘋果。'),
    g(c, 'He ___ a small family.', ['has', 'have', 'is', 'are'], 'has', '主詞 He 是第三人稱單數，「擁有」的動詞 have 要改成 has。', '他有一個小家庭。'),
    // ---- l ----
    l(c, 'Hello! My name is Amy.', '她說了什麼？', ['她的名字是艾咪', '她要去上學', '她很餓', '她要說再見'], '她的名字是艾咪', 'name 是名字，Amy 是她的名字。', '你好！我的名字是艾咪。'),
    l(c, 'I am hungry. I want bread.', '他想要什麼？', ['牛奶', '麵包', '蘋果', '茶'], '麵包', '最後一句 I want bread 就是想要麵包。', '我餓了。我想要麵包。'),
    l(c, 'Goodbye, friend. Thanks!', '他說了什麼？', ['你好，朋友', '再見，朋友，謝謝', '請坐，朋友', '早安，家人'], '再見，朋友，謝謝', 'Goodbye 是再見，Thanks 是謝謝。', '再見，朋友。謝謝！'),
    l(c, [{ spk: 'A', text: 'Do you want milk or tea?' }, { spk: 'B', text: 'Tea, please.' }], 'B 想喝什麼？', ['牛奶', '水', '蘋果汁', '茶'], '茶', 'B 回答 Tea，就是要茶。', 'A：你要牛奶還是茶？B：請給我茶。'),
    l(c, 'I sleep at ten.', '他幾點睡覺？', ['六點', '八點', '十點', '九點'], '十點', 'ten 是十。', '我十點睡覺。'),
    l(c, 'I have a big family.', '你聽到的是哪一句？', ['I have a small family.', 'I have a big family.', 'I like my family.', 'I want a family.'], 'I have a big family.', 'big 是大，所以是大家庭。', '我有一個大家庭。'),
    l(c, 'My father eats rice every day.', '爸爸每天吃什麼？', ['麵包', '蛋', '米飯', '蘋果'], '米飯', 'rice 是米飯。', '我爸爸每天吃米飯。'),
    // ---- r ----
    r(c, '便條紙', 'Dad,\nThere is bread and milk.\nI am at a friend\'s home.\n- Amy', '爸爸，\n這裡有麵包和牛奶。\n我在朋友家。\n——艾咪', '艾咪在哪裡？', ['在學校', '在朋友家', '在家裡', '在商店'], '在朋友家', '便條寫 at a friend\'s home，就是在朋友家。'),
    r(c, '簡訊', 'Hi Tom! I want to eat rice.\nDo you want rice too?', '嗨，湯姆！我想吃米飯。\n你也想吃米飯嗎？', 'What does the writer ask Tom?', ['Does he have a friend?', 'Does he want rice too?', 'Is he hungry now?', 'Is he at home?'], 'Does he want rice too?', '最後一句問 Tom 想不想也吃米飯。'),
    r(c, '商店招牌', 'Fresh eggs and milk.\nOpen every day.', '新鮮的蛋和牛奶。\n每天營業。', '這家店怎麼樣？', ['只賣蘋果', '今天休息', '每天營業', '只賣水'], '每天營業', 'Open every day 就是每天營業。'),
    r(c, '簡訊', 'Mom, I am hungry.\nIs there rice at home?\n- Tom', '媽，我餓了。\n家裡有米飯嗎？\n——湯姆', '湯姆為什麼傳訊息？', ['他想買新書', '他生病了', '他餓了，想問家裡有沒有米飯', '他要去朋友家'], '他餓了，想問家裡有沒有米飯', '他說 I am hungry，又問有沒有 rice。'),
  ],
)
