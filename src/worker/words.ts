/**
 * Everything the pages say, in both languages. A text that holds HTML is marked
 * "HTML": what's put into those is escaped first. The Chinese is Taiwan's.
 */
import type { Language } from "./html.ts";

const link = (href: string, text: string): string => `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;

const ORIGINAL = link("https://github.com/Yukaii/taiwan-garbage-truck-map", "taiwan-garbage-truck-map");
const CLOUDFLARE = link("https://dash.cloudflare.com", "Cloudflare");
const inSettings = (language: Language) =>
  language === "en" ? `Go to ${CLOUDFLARE} and open this Worker, then <b>Settings</b> and <b>Variables and Secrets</b>.` : `到 ${CLOUDFLARE} 打開這個 Worker，再依序點 <b>Settings</b> 和 <b>Variables and Secrets</b>。`;

const en = {
  next: "Next",
  back: "Back",
  close: "You can close this page.",
  copy: "Copy",
  copied: "Copied",
  copiedByHand: "I copied it",
  settings: "Settings",
  whoMade: "Who made this?",
  /** HTML */
  unofficial: (version: string) => `It isn't made by a city. The times are the cities' open data, collected by ${ORIGINAL}. Version ${version}.`,

  // The PIN
  enterPin: "Enter your PIN",
  pin: "Your server's PIN",
  thenSettings: "Then you can change your settings.",
  wrongPin: "That PIN isn't right. Try again.",
  noPin: "This server has no PIN yet, or a too short one. Its first page says how to set it.",
  waitMinutes: (n: number) => `Too many wrong tries. Try again in ${n} minutes.`,
  waitHours: (n: number) => `Too many wrong tries. No PIN works for ${n} hours, or until you change it. Your assistants keep working.`,
  forgotPin: "Forgot your PIN?",
  /** HTML */
  newPin: `${inSettings("en")} Change <b>OWNER_PIN</b>. Your assistants stay connected.`,
  tooMany: "Too many tries",
  tryAgainIn: (n: number) => `Try again in ${n} minutes.`,

  // Connecting an assistant
  letUse: (who: string) => `Let ${who} look up garbage trucks?`,
  appHere: "an app on this computer",
  canDo: "It can only look things up. What it asks isn't saved here.",
  callsItself: (name: string) => `It calls itself “${name}”. `,
  onlyIfAsked: "Only if you just asked for this.",
  unknownApp: "We don't know this app. ",
  onlyIfSettingUp: "Go on only if you're setting it up yourself.",
  allow: "Allow",
  no: "No",
  notConnected: "OK, nothing was connected",
  connected: "Done",
  goingBack: (name: string) => `Going back to ${name}…`,
  goTo: (name: string) => `Go to ${name}`,
  yourApp: "your app",
  yourAssistant: "your assistant",
  incomplete: "Something is missing",
  startFromAssistant: "Go back to your assistant and start again.",
  tooOld: "This page is too old",
  finished: "This is already finished",
  finishedMore: "Go back to your assistant, and connect again if it isn't connected.",

  connectOne: "Connect an assistant",
  startAgain: "Start again",

  // Settings
  settingsClosed: "Settings are closed",
  closeSettings: "Close settings",
  nothingChanged: "Nothing was changed.",
  openSettings: "Open Settings",
  keep: "Keep it",
  assistants: "Assistants",
  noneYet: "None yet",
  whoCan: "Who can use this server?",
  nobodyCan: "No assistant is connected",
  since: (day: string) => `Since ${day}`,
  disconnect: "Disconnect",
  disconnectWho: (name: string) => `Disconnect ${name}?`,
  disconnectWhy: "It can't look things up here any more. You can connect it again.",
  goesBackTo: (host: string) => `It goes back to ${host}.`,
  disconnected: (name: string) => `${name} is disconnected`,
  didntKnow: "Didn't know this one?",
  /** HTML */
  didntKnowMore: `Then change your PIN too. ${inSettings("en")} Change <b>OWNER_PIN</b>.`,
  noName: "An app without a name",
  unknownAddress: "an unknown address",

  // Updates
  updates: "Updates",
  off: "Off",
  updatesTitle: "Turn on updates",
  /** HTML list */
  updatesSteps: ["Open GitHub. It's all filled in.", "Press <b>Commit changes…</b>", "Press <b>Commit changes</b> again.", "Wait a few minutes."],
  /** HTML list */
  updatesByHand: (to: string, from: string) => ["Open your copy on GitHub.", `Add a file named <b>${to}</b>.`, `Put in it what's in <b>${from}</b>.`, "Wait a few minutes."],
  openGitHub: "Open GitHub",
  updatesWhat: "What does it do?",
  updatesWhy: "Your server looks for a new version every day and installs it. Whoever makes it could then change what your server does, so turn it on only if you trust them. Without it nothing changes, also when the data does and this stops working.",

  // The first page: connecting an assistant
  which: "Which assistant do you use?",
  another: "Another one",
  copyAddress: "Copy your address",
  copyMessage: "Copy this message",
  needsNext: (name: string) => `You need it next, in ${name}.`,
  addIn: (name: string) => `Add it in ${name}`,
  open: (name: string) => `Open ${name}`,
  /** HTML: the assistants' own buttons, as their help pages gave them in December 2026 */
  steps: {
    claude: ["Press <b>+ Add</b>, then <b>Add custom connector</b>.", "Paste the address and press <b>Continue</b>.", "Press <b>Add</b>, then <b>Connect</b>."],
    chatgpt: ["Press <b>+</b>, then <b>Add custom MCP server</b>.", "Name it Garbage trucks and paste the address.", "Press <b>I understand and want to continue</b>, then <b>Create as a plugin</b>."],
  },
  copyAgain: "Copy it again",
  sendIt: "Send it as a message. Muse does the rest.",
  pasteIn: (name: string | undefined) => `Paste it in ${name ?? "your assistant"}`,
  lookFor: "Look for “Add a connector” in its settings.",
  pinFirst: "Choose a PIN first",
  pinTooShort: "Your PIN is too short",
  /** HTML list */
  setPin: (least: number) => [inSettings("en"), `Set the secret <b>OWNER_PIN</b>: a new PIN only you know, at least ${least} characters.`],
  didIt: "I've done it",
};

export type Words = typeof en;

/** Between Chinese and other letters goes a space */
const apart = (name: string): string => (/^[\x20-\x7e]+$/.test(name) ? ` ${name} ` : name);

const zh: Words = {
  next: "下一步",
  back: "返回",
  close: "可以關閉這個頁面了。",
  copy: "複製",
  copied: "已複製",
  copiedByHand: "我複製好了",
  settings: "設定",
  whoMade: "這是誰做的？",
  unofficial: (version) => `這不是任何縣市政府的服務。時間來自各縣市的開放資料，由 ${ORIGINAL} 整理。版本 ${version}。`,

  enterPin: "輸入 PIN 碼",
  pin: "你的伺服器 PIN 碼",
  thenSettings: "接著就能更改設定。",
  wrongPin: "PIN 碼不正確，請再試一次。",
  noPin: "這台伺服器還沒有 PIN 碼，或是太短。首頁有設定方法。",
  waitMinutes: (n) => `錯誤次數太多，請 ${n} 分鐘後再試。`,
  waitHours: (n) => `錯誤次數太多。${n} 小時內，或在你更換之前，任何 PIN 碼都無法使用。已連接的助理不受影響。`,
  forgotPin: "忘記 PIN 碼？",
  newPin: `${inSettings("zh")}更改 <b>OWNER_PIN</b>。已連接的助理不會中斷。`,
  tooMany: "嘗試次數太多",
  tryAgainIn: (n) => `請 ${n} 分鐘後再試。`,

  didIt: "我完成了",

  letUse: (who) => `讓${apart(who)}查垃圾車？`,
  appHere: "這台電腦上的程式",
  canDo: "它只能查詢。這台伺服器不會記下你問了什麼。",
  callsItself: (name) => `它自稱「${name}」。`,
  onlyIfAsked: "你自己要連接時才按允許。",
  unknownApp: "我們不認識這個程式。",
  onlyIfSettingUp: "你自己在設定時才繼續。",
  allow: "允許",
  no: "不允許",
  notConnected: "好，沒有連接任何東西",
  connected: "完成",
  goingBack: (name) => `正在回到${apart(name).trimEnd()}…`,
  goTo: (name) => `前往${apart(name).trimEnd()}`,
  yourApp: "你的程式",
  yourAssistant: "你的助理",
  incomplete: "少了一些資料",
  startFromAssistant: "請回到你的助理，重新開始。",
  tooOld: "這個頁面已過期",
  finished: "這已經完成了",
  finishedMore: "請回到你的助理。如果還沒連上，請再連接一次。",
  connectOne: "連接助理",
  startAgain: "請重新開始",

  settingsClosed: "設定已關閉",
  closeSettings: "關閉設定",
  nothingChanged: "沒有更改任何東西。",
  openSettings: "打開設定",
  keep: "保留",
  assistants: "助理",
  noneYet: "還沒有",
  whoCan: "誰能使用這台伺服器？",
  nobodyCan: "還沒有連接助理",
  since: (day) => `從 ${day} 開始`,
  disconnect: "中斷連接",
  disconnectWho: (name) => `要中斷${apart(name)}嗎？`,
  disconnectWhy: "它就不能再從這裡查詢。之後可以重新連接。",
  goesBackTo: (host) => `它會回到 ${host}。`,
  disconnected: (name) => `已中斷${apart(name).trimEnd()}`,
  didntKnow: "你不認識它？",
  didntKnowMore: `那也請更換 PIN 碼。${inSettings("zh")}更改 <b>OWNER_PIN</b>。`,
  noName: "沒有名稱的程式",
  unknownAddress: "不明的地址",

  updates: "更新",
  off: "關閉",
  updatesTitle: "開啟自動更新",
  updatesSteps: ["打開 GitHub，內容都填好了。", "按 <b>Commit changes…</b>", "再按一次 <b>Commit changes</b>。", "等幾分鐘。"],
  updatesByHand: (to, from) => ["打開你在 GitHub 上的副本。", `新增名為 <b>${to}</b> 的檔案。`, `把 <b>${from}</b> 的內容放進去。`, "等幾分鐘。"],
  openGitHub: "打開 GitHub",
  updatesWhat: "這會做什麼？",
  updatesWhy: "你的伺服器會每天檢查並安裝新版本。做新版本的人因此能改變它的行為，所以信任對方才開啟。不開啟就不會有任何變化，即使資料改了格式、這個程式讀不懂了也一樣。",

  which: "你用哪個助理？",
  another: "其他助理",
  copyAddress: "複製你的網址",
  copyMessage: "複製這段訊息",
  needsNext: (name) => `下一步要貼到${apart(name).trimEnd()}。`,
  addIn: (name) => `在 ${name} 新增`,
  open: (name) => `打開 ${name}`,
  steps: {
    claude: ["按 <b>+ Add</b>，再按 <b>Add custom connector</b>。", "貼上網址，按 <b>Continue</b>。", "按 <b>Add</b>，再按 <b>Connect</b>。"],
    chatgpt: ["按 <b>+</b>，再按 <b>Add custom MCP server</b>。", "名稱填「垃圾車」，貼上網址。", "按 <b>I understand and want to continue</b>，再按 <b>Create as a plugin</b>。"],
  },
  copyAgain: "再複製一次",
  sendIt: "當作訊息傳給 Muse，剩下的交給它。",
  pasteIn: (name) => (name ? `貼到 ${name}` : "貼到你的助理"),
  lookFor: "在它的設定裡找「新增連接器」（Add a connector）。",
  pinFirst: "先選一組 PIN 碼",
  pinTooShort: "你的 PIN 碼太短",
  setPin: (least) => [inSettings("zh"), `設定密鑰 <b>OWNER_PIN</b>：只有你知道的新 PIN 碼，至少 ${least} 個字元。`],
};

export const WORDS: Record<Language, Words> = { en, zh };
