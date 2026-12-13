import { makeChapter, g, ord, l, r } from '../helpers'

const c = { mode: 'noob' as const, ch: 2 }

export const noob2 = makeChapter(
  'noob', 2, '第 2 章：睡不好的夜晚與怪歌聲',
  [
    '小八：「最近晚上都睡不好…難道說附近有惡夢貘在作怪？！衝啊!!」',
    '吉伊：「嗚…咿…！車站那邊傳來奇怪的聲音…可是大家一起就不怕！」',
    '烏薩奇：「呀哈—！嗚啦！（學會交通、學校與日常英文，討伐怪聲源頭！）」',
  ],
  { name: '惡夢貘', emoji: 'baku', taunt: '呼呼呼…讓我把你記好的單字全部吃進惡夢裡吧…', rage: '不准醒過來！惡夢泡泡全部炸開吧！！', defeat: '咕嚕…好清脆的英文發音…惡夢散開了…' },
  { name: '大鳥怪', emoji: 'bigbird', taunt: '嘎啊啊啊！！在天空飛翔的我，才不會被小小的討伐棒打到！', rage: '嘎——！！狂風俯衝！把你們全都吹跑！！', defeat: '咕嗚…羽毛都掉了…我飛走了啦…' },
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
    g(c, 'I go ___ school by bus.', ['to', 'in', 'on', 'is'], 'to', '去某個地方用 to。'),
    g(c, 'The book is ___ my bag.', ['in', 'at', 'to', 'from'], 'in', '東西放在包包裡面用 in。'),
    g(c, 'He ___ to work every day.', ['goes', 'go', 'going', 'gone'], 'goes', '他做一件事，go 要變成 goes。'),
    g(c, '___ she a teacher?', ['Is', 'Do', 'Are', 'Does'], 'Is', '她搭配 is，放前面變問句。'),
    g(c, 'Yesterday, I ___ to the city.', ['went', 'go', 'goes', 'going'], 'went', '昨天發生的事，go 要變成 went。'),
    g(c, '___ is my bag.', ['This', 'These', 'Are', 'Do'], 'This', '指一個近處的東西用 this。'),
    g(c, 'I come ___ Taiwan.', ['from', 'to', 'at', 'on'], 'from', '來自某地用 from。'),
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
