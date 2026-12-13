import { buildVocabBatch } from '../chapterBuilder'

/**
 * TOEIC Business Vocabulary — Batch 3 (Chapters 7–8, 60 words)
 * IDs: t181–t240
 */
export const toeicBatch3 = buildVocabBatch('toeic', 181, 7, [
  // =========================================================================
  // Chapter 7 (t181–t210): 鎧甲工房的採購與物流 (orders, shipping, inventory, budget)
  // =========================================================================
  ['acquire', 'v.', '取得', 'The workshop plans to acquire new tools.', '工房計畫取得全新的工具。'],
  ['acquisition', 'n.', '採購案', 'Management approved the equipment acquisition yesterday.', '管理層昨天核准了設備採購案。'],
  ['authorize', 'v.', '授權', 'Only the manager can authorize large orders.', '只有經理可以授權大筆訂單。'],
  ['batch', 'n.', '批次', 'Check every batch before sealing the boxes.', '封箱之前請檢查每一批次的貨品。'],
  ['carrier', 'n.', '貨運商', 'The carrier delivered all parcels on time.', '貨運商準時送達了所有包裹。'],
  ['catalog', 'n.', '型錄', 'Browse our updated summer product catalog.', '請瀏覽我們更新後的夏季產品型錄。'],
  ['clearance', 'n.', '清關', 'Customs clearance took less than two hours.', '海關清關花不到兩小時。'],
  ['commodity', 'n.', '商品', 'Prices for this raw commodity rose sharply.', '這項原料商品的價格大幅上漲。'],
  ['consignment', 'n.', '託運貨', 'Sign the form upon receiving the consignment.', '收到託運貨物時請在表單上簽名。'],
  ['container', 'n.', '貨櫃', 'Each steel container holds forty wooden crates.', '每個鋼製貨櫃可裝四十個木箱。'],
  ['custom', 'adj.', '客製的', 'They ordered custom uniforms for all staff.', '他們為所有員工訂製了客製制服。'],
  ['deplete', 'v.', '耗盡', 'Heavy holiday sales may deplete our stock.', '節日熱銷可能會耗盡我們的庫存。'],
  ['depot', 'n.', '轉運站', 'Trucks leave the central depot at dawn.', '卡車在黎明時分駛離中央轉運站。'],
  ['discrepancy', 'n.', '差異', 'Report any count discrepancy to the office.', '若發現數量差異請向辦公室回報。'],
  ['expedite', 'v.', '加速處理', 'We paid extra to expedite the shipment.', '我們支付額外費用以加速處理這批貨。'],
  ['export', 'v.', '出口', 'The factory will export goods to Europe.', '這家工廠將把貨品出口到歐洲。'],
  ['fulfill', 'v.', '完成訂單', 'Our warehouse can fulfill five hundred orders daily.', '我們的倉庫每天能完成五百筆訂單。'],
  ['import', 'v.', '進口', 'They import fine coffee beans from Brazil.', '他們從巴西進口優質咖啡豆。'],
  ['inbound', 'adj.', '入庫的', 'Inspect all inbound crates at gate two.', '請在二號門檢查所有入庫貨箱。'],
  ['logistics', 'n.', '物流', 'Smart logistics lowered our monthly shipping cost.', '智慧物流降低了我們每月的運費。'],
  ['merchandise', 'n.', '貨品', 'Arrange the new merchandise near the entrance.', '把新貨品擺放在入口附近。'],
  ['outbound', 'adj.', '出庫的', 'Label every outbound parcel before noon.', '中午前請幫所有出庫包裹貼上標籤。'],
  ['overstock', 'n.', '庫存過剩', 'Discount sales help clear seasonal overstock.', '特價促銷有助於消化季節性庫存過剩。'],
  ['packaging', 'n.', '包裝', 'Eco friendly packaging protects glass bottles well.', '環保包裝能妥善保護玻璃瓶。'],
  ['procurement', 'n.', '採購部門', 'Send the supply request to procurement today.', '今天請把物資申請單寄給採購部門。'],
  ['quantity', 'n.', '數量', 'Verify the exact quantity on the slip.', '請核對單據上的確切數量。'],
  ['quotation', 'n.', '報價單', 'Ask three vendors for a written quotation.', '請向三家廠商索取書面報價單。'],
  ['replenish', 'v.', '補貨', 'Staff replenish empty shelves every evening.', '員工每天傍晚都會補滿空貨架。'],
  ['surplus', 'n.', '剩餘物資', 'Store the surplus supplies in room three.', '把剩餘物資存放在三號儲藏室。'],
  ['tariff', 'n.', '關稅', 'A lower tariff boosted regional trade volume.', '較低的關稅帶動了區域貿易量。'],

  // =========================================================================
  // Chapter 8 (t211–t240): 除草高階・會議與簡報 (presentations, contracts, strategy)
  // =========================================================================
  ['accord', 'n.', '協議', 'Both firms signed a fair trade accord.', '兩家公司簽署了公平貿易協議。'],
  ['amend', 'v.', '修訂', 'We need to amend the delivery schedule.', '我們需要修訂交貨時程表。'],
  ['amendment', 'n.', '修正條款', 'Legal reviewed the contract amendment this morning.', '法務今天早上審閱了合約修正條款。'],
  ['briefing', 'n.', '簡報會議', 'Attend the morning briefing in room five.', '請到五號會議室參加早上的簡報會議。'],
  ['clause', 'n.', '條款', 'Read every clause before signing the paper.', '簽署文件前請詳閱每一項條款。'],
  ['collaborate', 'v.', '合作', 'Our teams collaborate closely on new projects.', '我們的團隊在新專案上密切合作。'],
  ['compelling', 'adj.', '有說服力的', 'She gave a compelling pitch to investors.', '她向投資人做了一場極具說服力的提案。'],
  ['conclude', 'v.', '結束', 'Let us conclude the meeting before five.', '讓我們在五點前結束這場會議。'],
  ['consensus', 'n.', '共識', 'The board reached a clear consensus today.', '董事會今天達成了明確的共識。'],
  ['convene', 'v.', '召開', 'Directors will convene next Monday at nine.', '主管們將於下週一早上九點召開會議。'],
  ['draft', 'n.', '草稿', 'Email the first draft by Friday afternoon.', '請在週五下午前寄出第一版草稿。'],
  ['executive', 'n.', '高階主管', 'An executive opened the annual summit.', '一位高階主管為年度高峰會致開幕詞。'],
  ['implement', 'v.', '執行', 'We will implement the safety plan immediately.', '我們將立即執行這項安全計畫。'],
  ['initiative', 'n.', '新計畫', 'This green initiative cuts paper waste significantly.', '這項環保新計畫大幅減少了紙張浪費。'],
  ['keynote', 'n.', '主題演講', 'Her keynote speech inspired the entire hall.', '她的主題演講鼓舞了全場聽眾。'],
  ['leverage', 'v.', '善用', 'Leverage our brand strength in new markets.', '在新市場中善用我們的品牌優勢。'],
  ['milestone', 'n.', '里程碑', 'Finishing phase one is a major milestone.', '完成第一階段是一項重大的里程碑。'],
  ['minutes', 'n.', '會議紀錄', 'Please share the meeting minutes with everyone.', '請把會議紀錄分享給大家。'],
  ['objective', 'n.', '目標', 'Our main objective is faster customer service.', '我們的主要目標是提供更快的客服。'],
  ['outsource', 'v.', '外包', 'They outsource website design to local studios.', '他們將網站設計外包給當地工作室。'],
  ['pitch', 'n.', '提案簡報', 'Practice your sales pitch one more time.', '再練習一次你的銷售提案簡報。'],
  ['proposal', 'n.', '企劃書', 'Submit your budget proposal before the deadline.', '請在截止日前提交你的預算企劃書。'],
  ['propose', 'v.', '提議', 'I propose moving the launch to April.', '我提議把上市日期移到四月。'],
  ['ratify', 'v.', '正式批准', 'Members voted to ratify the revised charter.', '成員投票正式批准了修訂後的章程。'],
  ['slides', 'n.', '投影片', 'Keep your presentation slides clean and readable.', '讓你的簡報投影片保持簡潔好讀。'],
  ['stakeholder', 'n.', '利害關係人', 'Update every key stakeholder every two weeks.', '每兩週向所有重要利害關係人更新進度。'],
  ['strategy', 'n.', '策略', 'Our marketing strategy focuses on young readers.', '我們的行銷策略聚焦在年輕讀者。'],
  ['target', 'n.', '目標客群', 'Define your target audience before running ads.', '投放廣告前先界定你的目標客群。'],
  ['terms', 'n.', '條件', 'Both parties agreed to the payment terms.', '雙方都同意這份付款條件。'],
  ['unanimous', 'adj.', '全體一致的', 'The committee passed the motion by unanimous vote.', '委員會以全體一致的票數通過該動議。'],
])
