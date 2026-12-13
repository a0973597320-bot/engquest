import { g, l, r, makeChapter } from '../helpers'

const c = { mode: 'toeic' as const, ch: 1 }

export const toeic1 = makeChapter(
  'toeic',
  1,
  '第 1 章：檢定考前特訓！鎧甲先生的職場規則',
  [
    '小八：「為了考過除草檢定、拿更高報酬，鎧甲先生幫我們準備了職場英文特訓！衝啊!!」',
    '吉伊：「嗚…咿…！好多會議跟信件規則…可是為了合格證書要加油…！」',
    '烏薩奇：「呀哈—！嗚啦！（用多益商務英文擊退辦公室擬態怪！）」',
  ],
  {
    name: '奇美拉小隊',
    emoji: 'chimera_squad',
    taunt: '茶水間跟會議室都是我們奇美拉小隊的地盤，你敢靠近嗎！？',
    rage: '全體圍上去！！讓你的會議永遠開不完！！',
    defeat: '嗚哇……逃跑囉……會議室還給你……',
  },
  {
    name: '那孩子（愛心形態）',
    emoji: 'anoko_heart',
    taunt: '加班……開會……變成這樣了……你也留下來陪我吧……',
    rage: '變成這樣了…不要啊…一百封急件全部壓下來！！',
    defeat: '……原來準時下班的感覺這麼好……這份企劃，通過了……',
  },
  ['tofu', 'giftbox', 'janken_rabbit', 'beetle'],
  [
    // ---------- Part 5 ----------
    g(c, 'The manager asked all staff to ___ the meeting on Friday.', ['attendance', 'attending', 'attend', 'attended'], 'attend', 'ask someone to 後面固定接原形動詞，所以選 attend（出席）。', '經理要求所有員工參加週五的會議。'),
    g(c, 'Please send the report ___ Monday morning.', ['until', 'by', 'during', 'since'], 'by', '表示「在某個期限之前完成」要用介系詞 by（by Monday morning）。', '請在週一早上前寄出報告。'),
    g(c, 'The new safety policy is ___ for all employees.', ['mandate', 'mandating', 'mandatorily', 'mandatory'], 'mandatory', 'be 動詞 is 後面接形容詞說明政策性質，mandatory 表示「強制性的」。', '這項新的安全政策對所有員工都是強制的。'),
    g(c, '___ the printer is broken, please use the one on the second floor.', ['Despite', 'Unless', 'Since', 'Whether'], 'Since', '前半句說明原因（印表機壞了）、後半句提出對策，連接詞用 Since（既然／因為）。', '既然印表機壞了，請使用二樓那一台。'),
    g(c, 'Yesterday, we ___ the meeting until Thursday.', ['postpone', 'postponing', 'will postpone', 'postponed'], 'postponed', '句首有 Yesterday（昨天）代表過去發生的事，動詞要選過去式 postponed。', '昨天我們把會議延期到了週四。'),
    g(c, 'Ms. Lin is well ___ for the sales supervisor position.', ['qualified', 'qualify', 'qualifying', 'qualification'], 'qualified', 'be qualified for 是商務高頻固定用法，意思是「符合……資格」。', '林小姐非常符合業務主管這個職位的資格。'),
    g(c, 'Candidates must ___ their forms before the deadline.', ['submission', 'submits', 'submit', 'submitting'], 'submit', '情態助動詞 must 後面固定接原形動詞 submit（提交）。', '應徵者必須在截止日前提交表格。'),
    g(c, 'The team worked ___ to finish the proposal on time.', ['efficient', 'efficiency', 'more efficient', 'efficiently'], 'efficiently', '空格用來修飾前面的動詞 worked，需要副詞 efficiently（有效率地）。', '團隊有效率地工作，以準時完成提案。'),
    g(c, 'Mr. Park has worked in the marketing department ___ 2018.', ['since', 'for', 'during', 'while'], 'since', '現在完成式搭配過去的「起始時間點（2018）」要用介系詞 since（自從）。', '朴先生自從 2018 年起就在行銷部門工作。'),
    g(c, 'Please contact me ___ you have any questions about the agenda.', ['then', 'if', 'nor', 'yet'], 'if', '連接「如果有任何問題」的條件子句，要用從屬連接詞 if。', '如果您對議程有任何疑問，請與我聯繫。'),

    // ---------- Part 2 ----------
    l(c, 'When is the deadline for the budget report?', '請選出最適當的回應', ['In the conference room.', 'Yes, I wrote it.', 'By the end of this week.'], 'By the end of this week.', '問「什麼時候」，要回答時間。', '預算報告的截止日是什麼時候？'),
    l(c, 'Could you send me the agenda before the meeting?', '請選出最適當的回應', ['Sure, I will email it this afternoon.', 'It was very long.', 'At the main entrance.', 'No, the meeting room is small.'], 'Sure, I will email it this afternoon.', '對方請你幫忙寄資料，答應並說明時間最自然。', '你可以在會議前把議程寄給我嗎？'),
    l(c, 'Who is going to interview the candidates?', '請選出最適當的回應', ['On the third floor.', 'The HR manager will.', 'About ten of them.'], 'The HR manager will.', '問「誰」，要回答人。', '誰要面試這些應徵者？'),
    l(c, 'Why was the conference postponed?', '請選出最適當的回應', ['It is in Chicago.', 'At two o\'clock.', 'Because the main speaker is sick.', 'Yes, it was very helpful.'], 'Because the main speaker is sick.', '問「為什麼」，要回答原因。', '研討會為什麼延期？'),
    l(c, 'Would you like to reschedule the appointment?', '請選出最適當的回應', ['Yes, next Tuesday works better for me.', 'No, I took the train.', 'The appointment book is new.'], 'Yes, next Tuesday works better for me.', '對方問要不要改期，回答「好，週二比較方便」最合理。', '你想要重新安排這個約定嗎？'),

    // ---------- Part 3 / 4 ----------
    l(c, [
      { spk: 'A', text: 'Did you see the email about the new vacancy?' },
      { spk: 'B', text: 'Yes, the company is hiring a sales supervisor.' },
      { spk: 'A', text: 'I think you should apply.' },
      { spk: 'B', text: 'You are right. I will submit my résumé tomorrow.' },
    ], 'What will Speaker B probably do tomorrow?', ['Attend a conference', 'Reschedule an appointment', 'Send a job application', 'Interview a candidate'], 'Send a job application', 'B 說明天要交履歷，也就是投遞求職申請。', 'A：你看到新職缺的那封信了嗎？\nB：看到了，公司要徵一位業務主管。\nA：我覺得你應該去應徵。\nB：你說得對，我明天會交履歷。'),
    l(c, 'Attention all staff. Tomorrow\'s training session has been moved from nine a.m. to two p.m. because the trainer is stuck in traffic. Please confirm your attendance with your supervisor.', 'What is the purpose of the announcement?', ['To announce a new supervisor', 'To change the time of a training', 'To cancel a conference', 'To explain a traffic rule'], 'To change the time of a training', '廣播說明天的培訓從早上九點改到下午兩點。', '各位同仁請注意：明天的培訓課程因講師塞車，從上午九點改到下午兩點。請向你的主管確認出席。'),
    l(c, [
      { spk: 'A', text: 'Are you available for a meeting at three?' },
      { spk: 'B', text: 'I have a client call until four.' },
      { spk: 'A', text: 'Then how about four thirty?' },
      { spk: 'B', text: 'That works. I will book the room.' },
    ], 'When will the meeting most likely be held?', ['At 3:00', 'At 4:00', 'At 4:30', 'At 5:00'], 'At 4:30', '兩人最後同意四點半開會。', 'A：你三點有空開會嗎？\nB：我四點前都有客戶電話。\nA：那四點半如何？\nB：可以，我來訂會議室。'),
    l(c, [
      { spk: 'A', text: 'The projector is not working.' },
      { spk: 'B', text: 'I will call the IT department right away.' },
      { spk: 'A', text: 'The presentation starts in ten minutes.' },
      { spk: 'B', text: 'Do not worry. They usually respond promptly.' },
    ], 'What are the speakers discussing?', ['A broken projector', 'A new employee', 'A late invoice', 'A job vacancy'], 'A broken projector', '開頭 A 就說投影機壞了。', 'A：投影機壞了。\nB：我馬上打給資訊部門。\nA：簡報十分鐘後就開始了。\nB：別擔心，他們通常很快就會回應。'),
    l(c, 'Hello, this is Karen from Sunrise Consulting. I am calling to confirm your interview on Wednesday at ten a.m. Please bring a copy of your résumé and arrive fifteen minutes early.', 'What is the listener asked to do?', ['Reschedule the interview', 'Call back on Thursday', 'Send an email attachment', 'Bring a copy of a résumé'], 'Bring a copy of a résumé', '留言最後請對方帶履歷影本並提早十五分鐘到。', '你好，我是日昇顧問公司的 Karen。我來確認你週三上午十點的面試，請帶一份履歷影本並提早十五分鐘抵達。'),

    // ---------- Part 7 ----------
    r(c, 'Email', 'Subject: Staff Meeting Change\nTo: All department heads\n\nThe weekly staff meeting will be held on Thursday at 10 a.m. instead of Wednesday. The location has also changed to Room 305. Please bring your monthly sales reports.\n\nLinda Chen', '主旨：員工會議更動\n收件者：所有部門主管\n\n每週員工會議將改在週四上午十點舉行，而不是週三。地點也改到 305 室。請帶上你們的月度業績報告。\n\nLinda Chen', 'What is the purpose of the email?', ['To announce a schedule change', 'To invite people to a party', 'To ask for a sales report', 'To introduce a new manager'], 'To announce a schedule change', '信中說會議從週三改到週四，還換了地點。'),
    r(c, 'Memo', 'To: All employees\nFrom: Human Resources\nRe: Annual Health Check\n\nAll employees must complete the annual health check by March 15. Appointments can be made online through the staff portal. Employees who miss the deadline will need to pay the fee themselves.', '收件者：全體員工\n寄件者：人力資源部\n主旨：年度健康檢查\n\n所有員工必須在 3 月 15 日前完成年度健康檢查。可透過員工入口網站線上預約。錯過截止日的員工需自行支付費用。', 'What are employees required to do?', ['Pay a fee online', 'Visit the HR office', 'Complete a health check by March 15', 'Make a portal for staff'], 'Complete a health check by March 15', '備忘錄說所有員工必須在三月十五日前完成健檢。'),
    r(c, 'Job Advertisement', 'Position: Marketing Assistant\nBrightCo is looking for a marketing assistant. Applicants should have a bachelor\'s degree and two years of related experience. Good communication skills are also important. Send your résumé to jobs@brightco.com by June 30.', '職缺：行銷助理\nBrightCo 正在徵求一位行銷助理。應徵者須有學士學位和兩年相關經驗，良好的溝通能力也很重要。請在 6 月 30 日前將履歷寄到 jobs@brightco.com。', 'What is required for the position?', ['A master\'s degree', 'Two years of related experience', 'Five years of management', 'Fluency in three languages'], 'Two years of related experience', '廣告寫明需要兩年相關經驗。'),

    // ---------- Part 6 ----------
    r(c, 'Notice', 'NOTICE\nThe office will be closed on Monday for the national holiday. Normal business hours will resume on Tuesday at 8:30 a.m. For urgent matters, please contact the duty manager by phone.', '公告\n辦公室週一因國定假日休息。週二上午 8:30 恢復正常上班時間。如有緊急事項，請以電話聯絡值班經理。', 'What is the notice mainly about?', ['A new duty manager', 'A change in salary', 'A holiday closure', 'A job vacancy'], 'A holiday closure', '公告重點是辦公室週一放假不開。'),
    r(c, 'Notice', 'PARKING NOTICE\nBecause of construction, the north parking lot will be closed from May 5 to May 12. Employees are asked to use the visitor lot behind Building B during this period. We apologize for the inconvenience.', '停車公告\n因施工，北側停車場將於 5 月 5 日至 5 月 12 日關閉。這段期間請員工使用 B 棟後方的訪客停車場。造成不便，敬請見諒。', 'What are employees asked to do?', ['Park in the visitor lot', 'Take the train to work', 'Move to Building B', 'Join the construction team'], 'Park in the visitor lot', '公告請員工在關閉期間改停訪客停車場。'),
    r(c, 'Announcement', 'Please join us in welcoming Tom Evans, who will start in the Finance Department on Monday. Tom previously worked as an accountant at Delta Group for six years. He will be sitting on the fourth floor, next to the meeting room.', '請一起歡迎 Tom Evans，他週一起將加入財務部。Tom 之前在 Delta 集團擔任會計師六年。他的座位在四樓，就在會議室旁邊。', 'Why was the announcement written?', ['To introduce a new employee', 'To advertise a vacancy', 'To announce a promotion', 'To postpone a meeting'], 'To introduce a new employee', '公告介紹新同事 Tom 的加入與座位。'),
  ],
)
