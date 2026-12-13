import { makeChapter, g, ord, l, r } from '../helpers'

const c = { mode: 'noob' as const, ch: 3 }

export const noob3 = makeChapter(
  'noob', 3, '第 3 章：高報酬！危險奇美拉出沒',
  [
    '小八：「這張委託單報酬超高！但聽說有危險的異變奇美拉出沒…我們一起上，衝啊!!」',
    '吉伊：「嗚…咿…！為了報酬要加油…！吃飽郎拉麵再出發！」',
    '烏薩奇：「呀哈—！嗚啦！（掌握購物、天氣與健康英文，拿下高額報酬！）」',
  ],
  { name: '奇妙生物群', emoji: 'chimera_party', taunt: '嘰嘰喳喳！市集裡的東西全都歸我們啦！', rage: '大家一起撲上去！！別想帶走任何單字！', defeat: '呼…我們一哄而散了…市集還給你們…' },
  { name: '那孩子（拉麵形態）', emoji: 'anoko_ramen', taunt: '……好香的拉麵……吃了這碗就忘掉所有英文吧……', rage: '變成這樣了…不要啊…所有英文碎片全都歸我！！', defeat: '……語言的光芒回來了……報酬交給你們吧……' },
  ['beetle', 'tofu', 'giftbox', 'janken_rabbit'],
  [
    ord(c, '我很累。', 'I am tired.', ['is'], 'I 搭配 am。'),
    ord(c, '今天很熱。', 'It is hot today.', ['are'], '說天氣用 It is。'),
    ord(c, '這件襯衫很便宜。', 'This shirt is cheap.', ['these'], '一件襯衫用 this。'),
    ord(c, '我需要一位醫生。', 'I need a doctor.', ['an'], 'doctor 以子音開頭，用 a。'),
    ord(c, '你現在感覺如何？', 'How do you feel now?', ['does'], '問你用 do。'),
    ord(c, '明天會下雨。', 'It will rain tomorrow.', ['rains'], 'will 後面動詞不加 s。'),
    ord(c, '我的頭很痛。', 'My head hurts.', ['hurt'], 'head 是一個，動詞加 s。'),
    ord(c, '她總是穿鞋子。', 'She always wears shoes.', ['wear'], '她做一件事，wear 加 s。'),
    g(c, 'It ___ cold today.', ['is', 'are', 'am', 'do'], 'is', '描述天氣常用「It is + 天氣形容詞」，主詞 It 要搭配 be 動詞 is。', '今天很冷。'),
    g(c, 'I ___ a new shirt yesterday.', ['bought', 'buy', 'buys', 'buying'], 'bought', '句尾有 yesterday（昨天），動詞 buy 要用不規則過去式 bought。', '我昨天買了一件新襯衫。'),
    g(c, 'How much ___ the shoes?', ['are', 'is', 'am', 'does'], 'are', 'shoes（鞋子）通常是成雙複數，be 動詞要搭配複數的 are。', '這雙鞋子多少錢？'),
    g(c, '___ you tired?', ['Are', 'Is', 'Do', 'Does'], 'Are', 'tired 是形容詞，主詞是 you，形成問句要把 be 動詞 Are 放在句首。', '你累了嗎？'),
    g(c, 'I go to the shop ___ the morning.', ['in', 'on', 'at', 'to'], 'in', '表示「在早上／下午／晚上」的固定用法是 in the morning。', '我早上去商店。'),
    g(c, 'I see a doctor ___ Monday.', ['on', 'in', 'at', 'to'], 'on', '特定的「星期幾」或「某一天」前面固定搭配介系詞 on。', '我星期一去看醫生。'),
    g(c, 'He ___ sick yesterday.', ['was', 'is', 'were', 'be'], 'was', '有 yesterday 表示過去時間，第三人稱單數 He 的過去式 be 動詞是 was。', '他昨天生病了。'),
    l(c, 'I am tired. I want to sleep.', '他想做什麼？', ['吃飯', '睡覺', '買鞋子', '看醫生'], '睡覺', 'sleep 是睡覺。', '我累了。我想睡覺。'),
    l(c, 'The price is cheap.', '價格怎麼樣？', ['很貴', '很便宜', '很大', '很舊'], '很便宜', 'cheap 是便宜。', '價格很便宜。'),
    l(c, [{ spk: 'A', text: 'How do you feel?' }, { spk: 'B', text: 'I am sick. My head hurts.' }], 'B 怎麼了？', ['他很開心', '他很餓', '他生病了，頭痛', '他很忙'], '他生病了，頭痛', 'sick 是生病，head hurts 是頭痛。', 'A：你覺得怎麼樣？B：我生病了。我頭痛。'),
    l(c, 'It will be hot tomorrow.', '明天天氣如何？', ['下雨', '很冷', '很熱', '很安靜'], '很熱', 'hot 是熱。', '明天會很熱。'),
    l(c, 'I need medicine.', '他需要什麼？', ['藥', '錢', '鞋子', '水'], '藥', 'medicine 是藥。', '我需要藥。'),
    l(c, 'We go to the shop now.', '你聽到的是哪一句？', ['We go to school now.', 'We go to the shop now.', 'We go home now.', 'We go to work now.'], 'We go to the shop now.', 'shop 是商店。', '我們現在去商店。'),
    l(c, [{ spk: 'A', text: 'Do you want this shirt?' }, { spk: 'B', text: 'Yes. I will pay now.' }], 'B 要做什麼？', ['付錢', '回家', '睡覺', '看醫生'], '付錢', 'pay 是付錢。', 'A：你要這件襯衫嗎？B：要。我現在付錢。'),
    r(c, '商店招牌', 'Shoes for sale.\nCheap price today.\nOpen at nine.', '鞋子特賣。\n今天價格便宜。\n九點開門。', '這家店賣什麼？', ['襯衫', '鞋子', '藥', '麵包'], '鞋子', 'Shoes for sale 就是賣鞋子。'),
    r(c, '簡訊', 'Mom, I am sick today.\nI am at the doctor now.\nI will be home at four.', '媽，我今天生病了。\n我現在在看醫生。\n我四點回家。', '他現在在哪裡？', ['在學校', '在看醫生', '在商店', '在家'], '在看醫生', 'I am at the doctor now。'),
    r(c, '藥袋上的字', 'Take medicine in the morning and at night.\nDrink water.', '早上和晚上吃藥。\n要喝水。', '什麼時候要吃藥？', ['只有中午', '早上和晚上', '只有早上', '每個小時'], '早上和晚上', 'in the morning and at night 就是早上和晚上。'),
    r(c, '簡訊', 'Hi Amy! It is cold today.\nWear a big shirt.\nSee you at six.', '嗨，艾咪！今天很冷。\n穿一件大襯衫。\n六點見。', '他要艾咪做什麼？', ['買新鞋子', '穿一件大襯衫', '去看醫生', '五點回家'], '穿一件大襯衫', 'Wear a big shirt 是穿一件大襯衫。'),
  ],
)
