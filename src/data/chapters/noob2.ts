import { makeChapter, g, ord, l, r } from '../helpers'

const c = { mode: 'noob' as const, ch: 2 }

export const noob2 = makeChapter(
  'noob', 2, '第 2 章：睡不好的夜晚與怪歌聲',
  [
    '小八：「最近晚上都睡不好…難道說附近有惡夢貘在作怪？！衝啊!!」',
    '吉伊：「嗚…咿…！車站那邊傳來奇怪的聲音…可是大家一起就不怕！」',
    '烏薩奇：「呀哈—！嗚啦！（學會交通、學校與日常英文，討伐怪聲源頭！）」',
  ],
  { name: '賽蓮海妖', emoji: 'siren', taunt: '♪ 聽聽我的歌聲吧…你能聽懂夜風裡的英文嗎？', rage: '♫ 高音共振！！讓你的耳朵嗡嗡作響吧！！', defeat: '♪ 居然沒被歌聲迷惑…你的聽力真厲害…' },
  { name: '三隻奇美拉', emoji: 'chimera_trio', taunt: '我們三個在車站前等很久了！不准搭車逃跑！', rage: '三倍壓迫感！！休想輕易過去！！', defeat: '咕嗚…居然被一一擊破了…路還給你們啦…' },
  ['janken_rabbit', 'giftbox', 'tofu', 'beetle'],
  [
    ord(c, '我去學校。', 'I go to school.', ['goes', 'at'], '「去某地」用 go to。'),
    ord(c, '公車在這裡。', 'The bus is here.', ['are'], 'bus 是一輛，用 is。'),
    ord(c, '他是學生。', 'He is a student.', ['an'], 'student 以子音開頭，用 a。'),
    ord(c, '老師在讀一本書。', 'The teacher reads a book.', ['read'], '老師是單數，動詞加 s。'),
    ord(c, '你的手機在哪裡？', 'Where is your phone?', ['are'], '手機只有一支，用 is。'),
    ord(c, '車站很近。', 'The station is near.', ['far'], 'near 是近，far 是遠。'),
    ord(c, '我們走路去上班。', 'We walk to work.', ['go'], '走路是 walk，去上班是 to work。'),
    ord(c, '請打開你的書。', 'Please open your book.', ['close'], 'open 是打開，close 是關上。'),
    g(c, 'I go ___ school by bus.', ['to', 'in', 'on', 'is'], 'to', '表示「前往某個地點」時，go 後面要接介系詞 to（go to school）。', '我搭公車去學校。'),
    g(c, 'The book is ___ my bag.', ['in', 'at', 'to', 'from'], 'in', '東西裝在包包「裡面」要用介系詞 in。', '那本書在我的包包裡。'),
    g(c, 'He ___ to work every day.', ['goes', 'go', 'going', 'gone'], 'goes', '主詞 He 是第三人稱單數，every day 表示日常習慣，go 要改成 goes。', '他每天都去上班。'),
    g(c, '___ she a teacher?', ['Is', 'Do', 'Are', 'Does'], 'Is', '句中沒有一般動詞，且主詞是 she，要把對應的 be 動詞 Is 移到句首形成問句。', '她是老師嗎？'),
    g(c, 'Yesterday, I ___ to the city.', ['went', 'go', 'goes', 'going'], 'went', '句首有 Yesterday（昨天）表示過去發生的事，go 要改成過去式 went。', '昨天我去了城市。'),
    g(c, '___ is my bag.', ['This', 'These', 'Are', 'Do'], 'This', '後面接單數動詞 is 與單數名詞 my bag，指近處的單一物品要用 This。', '這是我的包包。'),
    g(c, 'I come ___ Taiwan.', ['from', 'to', 'at', 'on'], 'from', 'come from 是固定片語，表示「來自某個地方」。', '我來自台灣。'),
    l(c, 'The bus is near the station.', '公車在哪裡？', ['車站附近', '學校裡', '家裡', '很遠的城市'], '車站附近', 'near 是附近。', '公車在車站附近。'),
    l(c, 'I walk to school.', '他怎麼去學校？', ['搭公車', '走路', '開車', '跑步'], '走路', 'walk 是走路。', '我走路去學校。'),
    l(c, [{ spk: 'A', text: 'Where is the teacher?' }, { spk: 'B', text: 'She is in the room.' }], '老師在哪裡？', ['在車站', '在學校外面', '在房間裡', '在家'], '在房間裡', 'in the room 是在房間裡。', 'A：老師在哪裡？B：她在房間裡。'),
    l(c, 'I study English at school.', '他在學什麼？', ['數學', '音樂', '英文', '畫畫'], '英文', 'English 是英文。', '我在學校學英文。'),
    l(c, 'Please open your book.', '老師要學生做什麼？', ['打開書', '關上門', '寫名字', '回家'], '打開書', 'open 是打開，book 是書。', '請打開你的書。'),
    l(c, 'My friend is busy.', '你聽到的是哪一句？', ['My friend is tired.', 'My friend is here.', 'My friend is busy.', 'My friend is quiet.'], 'My friend is busy.', 'busy 是忙碌的。', '我的朋友很忙。'),
    l(c, 'I work in a big city.', '他在哪裡工作？', ['小鎮', '大城市', '學校', '車站'], '大城市', 'big city 是大城市。', '我在大城市工作。'),
    r(c, '圖書館告示', 'Quiet, please.\nStudents are reading.', '請保持安靜。\n學生們正在閱讀。', '這張告示的意思是？', ['請大聲說話', '請保持安靜', '請打開門', '請買書'], '請保持安靜', 'Quiet, please 就是請安靜。'),
    r(c, '簡訊', 'I am at the station.\nThe bus is late. Please wait.', '我在車站。\n公車晚到了。請等一下。', '傳訊息的人在哪裡？', ['學校', '家裡', '車站', '商店'], '車站', '第一句說 I am at the station。'),
    r(c, '便條紙', 'Tom, your phone is in my bag.\nCome to my room at six.', '湯姆，你的手機在我的包包裡。\n六點來我的房間。', "Where is Tom's phone?", ['In his room', 'In the writer\'s bag', 'At school', 'On the bus'], "In the writer's bag", 'your phone is in my bag，手機在寫字的人包包裡。'),
    r(c, '簡訊', 'Hi Amy, I am very busy today.\nI work in the city.\nI come home at seven.', '嗨，艾咪，我今天很忙。\n我在城裡上班。\n我七點回家。', '他幾點回家？', ['五點', '六點', '七點', '八點'], '七點', 'I come home at seven。'),
  ],
)
