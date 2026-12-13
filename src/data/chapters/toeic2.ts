import { g, l, r, makeChapter } from '../helpers'

const c = { mode: 'toeic' as const, ch: 2 }

export const toeic2 = makeChapter(
  'toeic',
  2,
  '第 2 章：跨區特級討伐出差',
  [
    '小八：「我們接到跨區特級討伐出差了！財務、合約跟跨國物流全部都要搞定，衝啊!!」',
    '吉伊：「嗚…咿…！單據堆得像山一樣高…為了報酬要加油…！」',
    '烏薩奇：「呀哈—！嗚啦！（討伐跨國職場大魔王，直攻檢定上位者！）」',
  ],
  {
    name: '賽蓮海妖',
    emoji: 'siren',
    taunt: '♪ 客服專線永遠忙線中…你聽得出這通跨國電話的重點嗎？',
    rage: '♫ 語速加快！！把所有訂單細節全部混在一起！！',
    defeat: '♪ 居然全部都聽懂了…這筆退款我立刻核准…',
  },
  {
    name: '那孩子（拉麵形態）',
    emoji: 'anoko_ramen',
    taunt: '……跨國簡報一片空白……先吃碗拉麵放棄合約吧……',
    rage: '變成這樣了…不要啊…所有貨櫃無限延遲！！',
    defeat: '……你的商務英文無懈可擊……貨櫃全數準時放行……',
  },
  ['giftbox', 'beetle', 'tofu', 'janken_rabbit'],
  [
    // ---------- Part 5 ----------
    g(c, 'Please submit the original ___ to claim your refund.', ['receive', 'receipt', 'received', 'receiving'], 'receipt', '形容詞 original 後面要接名詞，receipt 是「收據」，符合申請退款情境。', '請提交原始收據以申請退款。'),
    g(c, 'The supplier ___ the goods to our warehouse yesterday.', ['deliver', 'delivers', 'delivering', 'delivered'], 'delivered', '句尾有 yesterday 表示過去發生的事，動詞 deliver 要用過去式 delivered。', '供應商昨天已將貨物送到我們的倉庫。'),
    g(c, 'The company will ___ the contract next month.', ['renew', 'renewal', 'renewed', 'renewing'], 'renew', '助動詞 will 後面固定接原形動詞 renew（續約）。', '公司將在下個月續簽合約。'),
    g(c, 'All invoices are ___ within thirty days.', ['pay', 'payable', 'paying', 'payment'], 'payable', 'be 動詞 are 後面接形容詞，payable 表示「應支付的」。', '所有發票皆須於三十天內付款。'),
    g(c, 'The shipment arrived ___ because of the storm.', ['lately', 'latest', 'late', 'lateness'], 'late', 'arrived late 表示「晚到／延誤抵達」；lately 是「最近」，語意不符。', '因為暴風雨的關係，這批貨物晚到了。'),
    g(c, '___ you spend more than $100, you will receive free delivery.', ['Despite', 'If', 'During', 'Because of'], 'If', '空格後接完整句子且為「條件假設」關係，要用連接詞 If（如果）。', '如果您消費超過 100 美元，即可享有免運費服務。'),
    g(c, 'Customers may return ___ items within fourteen days.', ['defect', 'defects', 'defectively', 'defective'], 'defective', '空格用來修飾後方的名詞 items，要選形容詞 defective（有瑕疵的）。', '顧客可在十四天內退回有瑕疵的商品。'),
    g(c, 'We apologize ___ the inconvenience caused by the delay.', ['for', 'at', 'with', 'on'], 'for', 'apologize for 是職場書信固定搭配，意思是「為某事致歉」。', '我們對於延誤所造成的不便深表歉意。'),
    g(c, 'The flight to Tokyo has been ___ due to bad weather.', ['cancel', 'canceled', 'cancels', 'canceling'], 'canceled', 'has been 後面接過去分詞（p.p.）構成被動語態，表示航班「被取消了」。', '飛往東京的班機因天候不佳已被取消。'),
    g(c, 'The contract is valid ___ the end of December.', ['by', 'during', 'while', 'until'], 'until', '合約效力「持續到」十二月底，表示狀態延續至某時間點要用 until。', '這份合約的有效期直到十二月底為止。'),

    // ---------- Part 2 ----------
    l(c, 'How long is the warranty?', '請選出最適當的回應', ['It is in the box.', 'For two years.', 'Yes, I bought it.'], 'For two years.', 'How long 問期間，要回答一段時間。', '保固期有多久？'),
    l(c, 'Has the shipment arrived yet?', '請選出最適當的回應', ['I sent the invoice.', 'A new warehouse.', 'Not yet, but it should be here tomorrow.'], 'Not yet, but it should be here tomorrow.', '問「到了嗎」，回答「還沒，明天應該會到」最合理。', '那批貨到了嗎？'),
    l(c, 'Would you like to pay by cash or credit card?', '請選出最適當的回應', ['About twenty dollars.', 'Credit card, please.', 'Yes, I would like a receipt.', 'The bank is closed.'], 'Credit card, please.', '二選一的問句，要從中選一個回答。', '你想用現金還是信用卡付款？'),
    l(c, 'Why was my refund delayed?', '請選出最適當的回應', ['It is refundable.', 'Next to the post office.', 'There was a problem with your bank account.'], 'There was a problem with your bank account.', '問「為什麼」，要說明原因。', '我的退款為什麼延遲了？'),
    l(c, 'Could you reserve a table for six at seven?', '請選出最適當的回應', ['The table is made of wood.', 'I will take the six o\'clock train.', 'Certainly. May I have your name?', 'Yes, it was seven dollars.'], 'Certainly. May I have your name?', '客人要訂位，店員答應並詢問姓名最自然。', '你可以幫我訂七點六個人的位子嗎？'),

    // ---------- Part 3 / 4 ----------
    l(c, [
      { spk: 'A', text: 'I received my order, but the screen is cracked.' },
      { spk: 'B', text: 'I am sorry about that. Would you like a refund or a replacement?' },
      { spk: 'A', text: 'A replacement, please.' },
      { spk: 'B', text: 'No problem. We will ship it today.' },
    ], 'What does the customer want?', ['A full refund', 'A new item', 'A longer warranty', 'A free upgrade'], 'A new item', '客人說要 replacement，也就是換新品。', 'A：我收到訂單了，但是螢幕裂了。\nB：很抱歉。您想要退款還是換貨？\nA：請幫我換貨。\nB：沒問題，我們今天就寄出。'),
    l(c, 'Attention passengers on Flight 208 to Singapore. Due to heavy fog, your departure has been delayed by two hours. Please remain near Gate 12 for further updates.', 'Why is the flight delayed?', ['A technical problem', 'A late crew', 'Heavy fog', 'A strike'], 'Heavy fog', '廣播說因為濃霧所以延誤兩小時。', '飛往新加坡的 208 班機旅客請注意。由於濃霧，班機延後兩小時起飛。請留在 12 號登機門附近等待進一步消息。'),
    l(c, [
      { spk: 'A', text: 'Our budget for next quarter is very tight.' },
      { spk: 'B', text: 'Then we should negotiate a lower price with our supplier.' },
      { spk: 'A', text: 'Good idea. I will arrange a call.' },
      { spk: 'B', text: 'Great. Let me know the time.' },
    ], 'What will the speakers probably do?', ['Cancel a contract', 'Hire more staff', 'Visit a warehouse', 'Talk to a supplier'], 'Talk to a supplier', '他們決定和供應商協商價格，A 會安排通話。', 'A：我們下季的預算很緊。\nB：那我們應該跟供應商協商更低的價格。\nA：好主意，我來安排通話。\nB：太好了，時間確定後告訴我。'),
    l(c, 'Hi, this is Paul at the Grand Hotel. Your reservation for next Friday has been confirmed, and breakfast is complimentary. If you need to cancel, please call us forty-eight hours in advance.', 'What is mentioned about breakfast?', ['It is free.', 'It costs twenty dollars.', 'It is served at noon.', 'It must be reserved.'], 'It is free.', 'complimentary 的意思就是免費贈送。', '你好，我是格蘭飯店的 Paul。您下週五的訂房已確認，早餐免費。如需取消，請提前四十八小時來電。'),
    l(c, [
      { spk: 'A', text: 'Is the invoice for the office chairs ready?' },
      { spk: 'B', text: 'Not yet. The warehouse is still counting the items.' },
      { spk: 'A', text: 'The client wants it today.' },
      { spk: 'B', text: 'I will ask them to hurry.' },
    ], 'What is causing the delay?', ['A broken printer', 'A missing contract', 'A late payment', 'An item count'], 'An item count', 'B 說倉庫還在清點貨品，所以發票還沒好。', 'A：辦公椅的發票準備好了嗎？\nB：還沒，倉庫還在清點品項。\nA：客戶今天就要。\nB：我會請他們加快。'),

    // ---------- Part 7 ----------
    r(c, 'Email', 'Subject: Your order #4582\nDear Ms. Hsu,\n\nThank you for your order. Unfortunately, the blue desk lamp is out of stock. We can ship your other items now, or wait until June 10 and send everything together. Please let us know your choice.\n\nBest regards,\nCustomer Service', '主旨：您的訂單 #4582\n親愛的徐小姐：\n\n感謝您的訂購。很遺憾，藍色檯燈目前缺貨。我們可以先寄出您的其他商品，或等到 6 月 10 日再一起寄出。請告知您的選擇。\n\n客服部 敬上', 'What is Ms. Hsu asked to do?', ['Pay an overdue bill', 'Choose a delivery option', 'Return a defective lamp', 'Visit the warehouse'], 'Choose a delivery option', '信中請徐小姐決定要先寄部分商品，還是等全部一起寄。'),
    r(c, 'Email', 'Dear Mr. Gray,\n\nOur records show that invoice 7731 for $2,400 is two weeks overdue. Please make the payment by Friday to avoid a late fee. If you have already paid, please ignore this message.\n\nAccounts Department', '親愛的 Gray 先生：\n\n我們的紀錄顯示，金額 2,400 美元的 7731 號發票已逾期兩週。請在週五前付款以免產生滯納金。如果您已付款，請忽略此訊息。\n\n會計部', 'Why was the email sent?', ['To remind a client about a payment', 'To offer a discount', 'To confirm a delivery', 'To renew a contract'], 'To remind a client about a payment', '信中提到發票逾期，請對方在週五前付款。'),
    r(c, 'Memo', 'Business Trip Plan\nDepart: Taipei, Monday 8:00 a.m., Flight BR 12\nHotel: Park Inn, three nights\nReturn: Thursday evening\n\nAll expense receipts must be submitted to the Finance Department within one week after you return.', '出差計畫\n出發：週一上午 8:00 從台北起飛，班機 BR 12\n住宿：Park Inn，三晚\n回程：週四晚上\n\n所有費用收據須在返回後一週內交給財務部。', 'What must employees do after the trip?', ['Book another flight', 'Reserve a hotel room', 'Submit expense receipts', 'Write a sales report'], 'Submit expense receipts', '備忘錄最後說回來後一週內要交費用收據。'),

    // ---------- Part 6 ----------
    r(c, 'Notice', 'WARRANTY NOTICE\nAll products come with a one-year warranty. Damage caused by misuse is not covered. Please keep your receipt as proof of purchase.', '保固公告\n所有產品皆附一年保固。因使用不當造成的損壞不在保固範圍內。請保留收據作為購買證明。', 'According to the notice, what is NOT covered?', ['Damage from misuse', 'Products under one year', 'Items with a receipt', 'Replacement parts'], 'Damage from misuse', '公告明說因使用不當造成的損壞不在保固內。'),
    r(c, 'Notice', 'SHIPPING UPDATE\nDue to the holiday season, orders placed after December 20 will be delivered in January. Express shipping is available for an additional fee.', '運送公告\n因假期旺季，12 月 20 日後下的訂單將於一月送達。加收費用可選擇快遞運送。', 'What is the notice mainly about?', ['A new refund policy', 'A warehouse sale', 'A change in prices', 'A possible delivery delay'], 'A possible delivery delay', '公告提醒晚下單的訂單要到一月才會送到。'),
    r(c, 'Notice', 'HOTEL NOTICE\nCheck-out time is 11 a.m. Late check-out until 2 p.m. is available for a fee of $20. Please ask at the front desk before 9 a.m.', '飯店公告\n退房時間為上午 11 點。可付 20 美元延後至下午 2 點退房。請於上午 9 點前向櫃檯詢問。', 'What can guests do for $20?', ['Get a free breakfast', 'Stay in the room later', 'Book a larger room', 'Cancel a reservation'], 'Stay in the room later', '付 20 美元可以延後到下午兩點退房，也就是晚點離開房間。'),
  ],
)
