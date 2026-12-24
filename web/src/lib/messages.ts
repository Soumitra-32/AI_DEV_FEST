/**
 * Every sentence the app shows, as `[Bangla, English]`.
 *
 * Both languages sit on one line so a change to one cannot miss the other.
 * `{name}` marks a value; pass it already formatted for the language.
 */
export const messages = {
  "app.name": ["সঞ্চয় Copilot", "Shonchoy Copilot"],
  "app.demo": [
    "ডেমো: লেনদেনগুলো বানানো, কোনো আসল অ্যাকাউন্ট নয়।",
    "Demo: these transactions are made up, not from a real account.",
  ],
  "app.skip": ["মূল অংশে যান", "Skip to content"],
  "app.notADecision": [
    "এটি শুধু তথ্য। এটি কোনো ঋণ বা আর্থিক সিদ্ধান্ত নয়, আর এই অ্যাপ কোনো টাকা সরায় না।",
    "This is information only. It is not a loan or financial decision, and this app never moves money.",
  ],
  "language.label": ["ভাষা", "Language"],

  "nav.label": ["প্রধান মেনু", "Main menu"],
  "nav.home": ["হোম", "Home"],
  "nav.forecast": ["পূর্বাভাস", "Forecast"],
  "nav.plan": ["সঞ্চয়", "Savings"],
  "nav.spending": ["খরচ", "Spending"],
  "nav.tips": ["পরামর্শ", "Tips"],
  "nav.health": ["আর্থিক স্বাস্থ্য", "Money health"],
  "nav.signal": ["ধারাবাহিকতা", "Consistency"],
  "nav.metrics": ["যাচাই", "How we test"],
  "nav.more": ["আরও", "More"],

  "state.loading": ["হিসাব আনা হচ্ছে…", "Loading…"],
  "state.failed": ["তথ্য আনা গেল না।", "We could not load this."],
  "state.failedHint": [
    "ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন। সার্ভার ঘুমিয়ে থাকলে জাগতে এক মিনিট লাগতে পারে।",
    "Check your connection and try again. A sleeping server can take a minute to wake up.",
  ],
  "state.retry": ["আবার চেষ্টা করুন", "Try again"],
  "state.undo": ["ফিরিয়ে আনুন", "Undo"],


  "why.title": ["হিসাবটা কীভাবে হলো", "How this was worked out"],
  "why.assumed": ["যা ধরে নিয়েছি", "What we assumed"],
  "why.reason": ["কারণ", "Why"],

  /* Safe to spend */
  "safe.title": ["নিশ্চিন্তে খরচ করতে পারেন", "Safe to spend"],
  "safe.until": [
    "{date} পর্যন্ত, আপনার নিয়মিত খরচ বাদে।",
    "Until {date}, on top of your usual spending.",
  ],
  "safe.none": [
    "{date} পর্যন্ত বাড়তি খরচ না করাই ভালো। নিয়মিত খরচেই ব্যালেন্স নিরাপদ সীমার কাছে নামতে পারে।",
    "Best to avoid extra spending until {date}. Usual spending alone may bring your balance close to the safety buffer.",
  ],
  "safe.lowest": ["সাবধানি হিসাবে সবচেয়ে কম ব্যালেন্স ({date})", "Lowest cautious balance ({date})"],
  "safe.lowestSingle": ["সবচেয়ে কম সম্ভাব্য ব্যালেন্স ({date})", "Lowest expected balance ({date})"],
  "safe.buffer": ["নিরাপত্তার জন্য রাখা", "Kept as a safety buffer"],
  "safe.result": ["খরচ করতে পারেন", "Left to spend"],
  "safe.caution": [
    "পরীক্ষায় ১০০ বারের মধ্যে প্রায় {held} বার ব্যালেন্স এই সাবধানি সীমার উপরে ছিল। তাই এটি ভালো অনুমান, নিশ্চয়তা নয়।",
    "In testing, the balance stayed above this cautious line about {held} times in 100. It is a good estimate, not a guarantee.",
  ],

  /* Home */
  "home.title": ["{name}, আপনার টাকার খবর", "{name}, here is your money"],
  "home.titleNoName": ["আপনার টাকার খবর", "Your money"],
  "home.asOf": ["{date} পর্যন্ত লেনদেন অনুযায়ী", "Based on transactions up to {date}"],
  "home.balance": ["এখনকার ব্যালেন্স", "Current balance"],
  "home.seeForecast": ["১৪ দিনের পূর্বাভাস দেখুন", "See the 14-day forecast"],
  "home.ledger": ["গত {count} দিন", "Last {count} days"],
  "home.moneyIn": ["টাকা এসেছে", "Money in"],
  "home.moneyOut": ["টাকা খরচ হয়েছে", "Money out"],
  "home.fees": ["ফি", "Fees"],
  "home.leftOver": ["খরচের পর বাকি", "Left over"],
  "home.seeSpending": ["কোথায় খরচ হলো দেখুন", "See where it went"],
  "home.goalTitle": ["সঞ্চয়ের লক্ষ্য", "Savings goal"],
  "home.goalEmpty": [
    "এখনো কোনো লক্ষ্য ঠিক করেননি। কত টাকা, কত মাসে — বললেই হিসাব করে দেব সম্ভব কি না।",
    "You have not set a goal yet. Give an amount and a number of months, and we will check whether it fits.",
  ],
  "home.goalStart": ["লক্ষ্য ঠিক করুন", "Set a goal"],
  "home.goalOpen": ["লক্ষ্য খুলুন", "Open my goal"],

  /* Ask */
  "ask.title": ["টাকা নিয়ে প্রশ্ন করুন", "Ask about your money"],
  "ask.placeholder": ["যেমন: ৬ মাসে ৩০,০০০ টাকা জমাতে চাই", "For example: save 30,000 taka in 6 months"],
  "ask.submit": ["জিজ্ঞাসা করুন", "Ask"],
  "ask.thinking": ["উত্তর তৈরি হচ্ছে…", "Working on it…"],
  "ask.speak": ["মুখে বলুন", "Speak"],
  "ask.stop": ["শোনা বন্ধ করুন", "Stop listening"],
  "ask.listening": ["শুনছি…", "Listening…"],
  "ask.heard": ["যা শুনেছি তা ঠিক করে নিয়ে জিজ্ঞাসা করুন।", "Check what we heard, then press Ask."],
  "ask.examples": ["উদাহরণ", "Examples"],
  "ask.example.fees": ["আমার ফি কত গেল?", "How much did I pay in fees?"],
  "ask.example.spending": ["আমার লেনদেন বুঝিয়ে দাও", "Explain my transactions"],
  "ask.example.goal": ["৬ মাসে ৩০,০০০ টাকা জমাতে চাই", "Save 30,000 taka in 6 months"],
  "ask.answer": ["উত্তর", "Answer"],
  "ask.byAi": ["এআই লিখেছে; সংখ্যাগুলো আপনার লেনদেন থেকে", "Written by AI, using figures from your transactions"],
  "ask.byRule": ["আপনার লেনদেন থেকে হিসাব করা", "Worked out from your transactions"],
  "ask.failed": ["উত্তর আনা গেল না। আবার চেষ্টা করুন।", "We could not get an answer. Please try again."],
  "ask.unsupported": ["এই ব্রাউজারে ভয়েস কাজ করে না। লিখে জিজ্ঞাসা করুন।", "Voice does not work in this browser. Please type."],
  "ask.denied": ["মাইক ব্যবহারের অনুমতি দিন, অথবা লিখে জিজ্ঞাসা করুন।", "Allow the microphone, or type instead."],
  "ask.noMic": ["কোনো মাইক পাওয়া যায়নি। লিখে জিজ্ঞাসা করুন।", "No microphone found. Please type."],
  "ask.offline": ["ভয়েসের জন্য ইন্টারনেট লাগে। সংযোগ দেখে আবার বলুন।", "Voice needs the internet. Check your connection and try again."],
  "ask.noSpeech": ["কিছু শোনা যায়নি। আবার বলুন।", "We did not hear anything. Please try again."],
  "ask.goalFound": ["সঞ্চয়ের লক্ষ্য বুঝেছি", "We heard a savings goal"],
  "ask.checkGoal": ["হিসাব করে দেখুন", "Check this goal"],

  /* Forecast */
  "forecast.title": ["আগামী ১৪ দিন", "The next 14 days"],
  "forecast.subtitle": [
    "আপনার আগের লেনদেন দেখে ধারণা করা — নিশ্চিত প্রতিশ্রুতি নয়।",
    "An estimate from your past transactions, not a promise.",
  ],
  "forecast.window": ["কোন সময়ের পূর্বাভাস", "Which period"],
  "forecast.window.latest": ["এখন থেকে", "From now"],
  "forecast.window.month_end": ["মাসের শেষ থেকে (২৮ তারিখ)", "From month end (the 28th)"],
  "forecast.monthEndNote": [
    "{date} পর্যন্ত লেনদেন দেখে মাসের শেষ কয়দিনের পূর্বাভাস।",
    "How the last days of the month looked, using only transactions up to {date}.",
  ],
  "forecast.balanceChart": ["প্রতিদিনের শেষে ব্যালেন্স", "Balance at the end of each day"],
  "forecast.balanceLine": ["সম্ভাব্য ব্যালেন্স", "Expected balance"],
  "forecast.rangeBand": ["যে সীমায় থাকার কথা", "Likely range"],
  "forecast.bufferLine": ["নিরাপত্তার সীমা {amount}", "Safety buffer {amount}"],
  "forecast.rangeNote": [
    "পরীক্ষায় আসল ব্যালেন্স ১০০ বারের মধ্যে {measured} বার এই সীমায় ছিল (লক্ষ্য {target})।",
    "In testing, the real balance landed inside this range {measured} times in 100 (target {target}).",
  ],
  "forecast.flowChart": ["প্রতিদিন আসা ও যাওয়া টাকা", "Money in and out each day"],
  "forecast.in": ["আসবে", "In"],
  "forecast.out": ["যাবে", "Out"],
  "forecast.fee": ["ফি", "Fee"],
  "forecast.net": ["পার্থক্য", "Net"],
  "forecast.balance": ["ব্যালেন্স", "Balance"],
  "forecast.day": ["তারিখ", "Day"],
  "forecast.tightTitle": ["টানের দিন", "Tight days"],
  "forecast.tightDay": ["টানের দিন", "Tight day"],
  "forecast.tight.below_buffer": ["ব্যালেন্স নিরাপত্তার সীমার নিচে নামতে পারে", "Balance may fall below the safety buffer"],
  "forecast.tight.both": [
    "খরচ আয়ের চেয়ে বেশি, আর ব্যালেন্সও সীমার নিচে নামতে পারে",
    "More going out than in, and the balance may fall below the buffer",
  ],
  "forecast.noTight": [
    "কোনো টানের দিন দেখা যাচ্ছে না। সবচেয়ে বেশি খরচ হতে পারে এই দিনগুলোতে:",
    "No tight days ahead. These days are likely to cost the most:",
  ],
  "forecast.monthEndLift": [
    "আগের মাসগুলোতে ২৮ তারিখ থেকে আপনার দৈনিক খরচ প্রায় {percent}% বেশি ছিল; সেটা হিসাবে ধরা আছে।",
    "In past months your daily spending rose about {percent}% from the 28th. That is included here.",
  ],
  "forecast.table": ["দিন ধরে হিসাব", "Day by day"],
  "forecast.drivers": ["মডেল যা দেখে খরচ অনুমান করেছে", "What moved the spending estimate"],
  "forecast.driversNote": [
    "প্রতিটি বিষয় দৈনিক খরচের অনুমান কতটা বাড়িয়েছে বা কমিয়েছে।",
    "How much each one raised or lowered the estimate of daily spending.",
  ],
  "forecast.raises": ["{amount} বাড়িয়েছে", "raised it by {amount}"],
  "forecast.lowers": ["{amount} কমিয়েছে", "lowered it by {amount}"],
  "forecast.accuracy": ["কতটা ভুল হতে পারে", "How far off it can be"],
  "forecast.accuracyBody": [
    "নতুন ব্যবহারকারীদের উপর পরীক্ষায় ১৪ দিনের খরচের অনুমান গড়ে {model} এদিক-ওদিক হয়েছে। শুধু আগের গড় ধরলে ভুল হতো {baseline}।",
    "On people it had never seen, the 14-day spending estimate was off by {model} on average. Using only a past average would be off by {baseline}.",
  ],
  "forecast.next": ["এই হিসাব দিয়ে সঞ্চয়ের লক্ষ্য দেখুন", "Use this to check a savings goal"],

  "explain.forecast": [
    "{days} দিনে ফি বাদে আপনার হাতে প্রায় {net} বাড়তে পারে।",
    "Over {days} days you may end up about {net} ahead after fees.",
  ],
  "explain.forecastLoss": [
    "{days} দিনে ফি সহ আপনার ব্যালেন্স প্রায় {net} কমতে পারে।",
    "Over {days} days your balance may drop by about {net}, fees included.",
  ],
  "explain.model": ["আয়-খরচের মাত্রা এসেছে প্রশিক্ষিত মডেল থেকে।", "The level of money in and out comes from the trained model."],
  "explain.anchor_level": [
    "আপনার শেষ ২৮ দিনের গড় ধরা হয়েছে। আপনার শেষ {windows}টি দুই-সপ্তাহে মডেলের ভুল ছিল গড়ে {model}, আর আপনার নিজের গড়ের ভুল মাত্র {own}।",
    "Uses your own average of the last 28 days. Over your last {windows} two-week periods the model was off by {model}, your own average by only {own}.",
  ],
  "explain.anchor_flows": [
    "আপনার শেষ ২৮ দিনের গড় ধরা হয়েছে, কারণ মডেলের হিসাব আপনার নিজের আয়-খরচের সাথে মেলেনি।",
    "Uses your own average of the last 28 days, because the model did not agree with your own money in and out.",
  ],
  "explain.rule": [
    "মডেল পাওয়া যায়নি, তাই আপনার সাম্প্রতিক গড় ধরা হয়েছে।",
    "The model was not available, so this uses your recent average.",
  ],
  "explain.buffer": [
    "নিরাপত্তার জন্য {days} দিনের স্বাভাবিক খরচ আলাদা রাখা হয়েছে।",
    "{days} days of usual spending are kept aside as a safety buffer.",
  ],

  /* Plan */
  "plan.title": ["সঞ্চয়ের লক্ষ্য", "Savings goal"],
  "plan.subtitle": [
    "কত টাকা, কত মাসে জমাতে চান? আপনার হাতে কত থাকে তা দেখে জানাব সম্ভব কি না।",
    "How much, and by when? We check it against what you actually have left each month.",
  ],
  "plan.goal": ["কত টাকা (৳)", "Amount (৳)"],
  "plan.months": ["কত মাসে", "Months"],
  "plan.goalError": ["১ থেকে {max} এর মধ্যে একটি পরিমাণ লিখুন।", "Enter an amount between ৳1 and {max}."],
  "plan.monthsError": ["১ থেকে {max} এর মধ্যে পুরো মাস লিখুন।", "Enter whole months between 1 and {max}."],
  "plan.submit": ["হিসাব করুন", "Check this goal"],
  "plan.templates": ["অথবা এখান থেকে শুরু করুন", "Or start from one of these"],
  "plan.templatesNote": [
    "পরিমাণগুলো আপনার আয় দেখে ধরা, কোনো আসল দাম নয়।",
    "Amounts are sized to your income. They are not real prices.",
  ],
  "plan.templateLine": ["{months} মাসে {amount}", "{amount} in {months} months"],
  "plan.fits": ["সম্ভব: মাসে {required} জমালেই হবে।", "This fits: save {required} a month."],
  "plan.doesNotFit": [
    "এখনকার হিসাবে সম্ভব নয়: মাসে {required} লাগবে, আপনি পারবেন {feasible}।",
    "This does not fit yet: it needs {required} a month and you can manage {feasible}.",
  ],
  "plan.surplus": ["মাসে হাতে থাকে", "Left over each month"],
  "plan.buffer": ["{buffer} নিরাপত্তার টাকা গড়তে", "Towards a {buffer} safety buffer"],
  "plan.feasible": ["মাসে জমাতে পারবেন", "You can save each month"],
  "plan.required": ["লক্ষ্যের জন্য লাগবে", "The goal needs"],
  "plan.assumption.months": [
    "আপনার পুরো মাসগুলোর (এ পর্যন্ত {months}টি) মাঝারি মাসটি ধরে হিসাব করা হয়েছে, তাই একটি অস্বাভাবিক ভালো বা খারাপ মাসে হিসাব খুব একটা বদলায় না।",
    "The monthly figure is the middle one of your full months ({months} so far), so one unusually good or bad month hardly changes it.",
  ],
  "plan.assumption.buffer": [
    "নিরাপত্তার টাকা মানে আপনার তিন দিনের স্বাভাবিক খরচ। এটি একবারই আলাদা করা হয়, পুরো পরিকল্পনার মাসগুলোতে সমান ভাগে।",
    "The safety buffer is three days of your normal spending. It is set aside once, spread evenly over the plan.",
  ],
  "plan.assumption.promise": [
    "সম্ভব মানে নিশ্চিত নয়: আমাদের পরীক্ষায় কিছু পরিকল্পনা ধরে রাখা যায়নি।",
    "A yes is not a promise: in our tests, some plans did not hold.",
  ],
  "plan.assumption.partial": [
    "এখনো পুরো এক মাসের হিসাব নেই, তাই এ কয়দিনের হিসাব মাসে টেনে দেখানো হয়েছে। পুরো মাস হলে হিসাব আরও নির্ভরযোগ্য হবে।",
    "You do not have a full month of history yet, so this scales the days so far up to a month. It will be more reliable after a full month.",
  ],
  "plan.tightDays": [
    "এই দিনগুলোতে টান পড়তে পারে, জমার টাকায় তখন হাত দেবেন না: {dates}",
    "These days may be tight, so leave your savings alone then: {dates}",
  ],
  "plan.options": ["আপনার সামনে যা যা পথ আছে", "Your options"],
  "plan.use": ["এটা ধরে হিসাব করুন", "Check this instead"],
  "plan.option.smaller_goal": ["লক্ষ্য কমান", "Aim lower"],
  "plan.option.longer_time": ["সময় বাড়ান", "Take longer"],
  "plan.option.spending_lever": ["খরচ কমান", "Spend less"],
  "plan.option.no_room.smaller_goal": [
    "নিরাপত্তার টাকা রাখার পর মাসে জমানোর মতো কিছু থাকে না, তাই ছোট লক্ষ্যও এখন সম্ভব নয়।",
    "After the safety buffer nothing is left to save, so a smaller goal does not fit either.",
  ],
  "plan.option.no_room.longer_time": [
    "আগে মাসিক খরচ থেকে কিছু টাকা না বাঁচালে সময় বাড়িয়েও লাভ হবে না।",
    "Taking longer does not help until some monthly cash is freed up.",
  ],
  "plan.option.no_room.spending_lever": [
    "মাসে আরও {gap} বাঁচাতে হবে।",
    "You would need to free up {gap} more a month.",
  ],
  "plan.option.fits": ["লক্ষ্যটি এখনই সম্ভব, কিছু বদলাতে হবে না।", "The goal already fits, so nothing needs to change."],
  "plan.option.reduce_to": ["{months} মাসই রাখুন, লক্ষ্য {goal} করুন।", "Keep {months} months and aim for {goal}."],
  "plan.option.extend_to": ["{goal} লক্ষ্যই রাখুন, সময় {months} মাস করুন।", "Keep the {goal} goal and take {months} months."],
  "plan.option.free_up": [
    "মাসে আরও {gap} বাঁচান, যেমন ক্যাশ-আউট কমিয়ে।",
    "Free up {gap} more a month, for example with fewer cash-outs.",
  ],
  "plan.option.nothing": ["কিছু না বদলালে", "Change nothing"],
  "plan.option.nothingBody": [
    "সেটাও আপনার সিদ্ধান্ত। {months} মাসে নতুন করে কিছু জমবে না, আর ক্যাশ-আউট ফিতে যাবে প্রায় {fee}।",
    "That is your choice too. In {months} months you set nothing aside and pay about {fee} in cash-out fees.",
  ],
  "plan.save": ["এই লক্ষ্য সংরক্ষণ করুন", "Save this goal"],
  "plan.replace": ["আগের লক্ষ্যের বদলে এটা রাখুন", "Replace my saved goal"],
  "plan.replaceNote": [
    "আপনার আগের লক্ষ্য আর তার জমার হিসাব মুছে যাবে।",
    "This removes your earlier goal and the amounts recorded for it.",
  ],
  "plan.saveNote": [
    "শুধু এই ফোন বা কম্পিউটারে থাকবে। কোনো টাকা কাটা হবে না।",
    "Kept on this device only. No money is taken.",
  ],

  /* Saved goal */
  "goal.title": ["আমার লক্ষ্য", "My goal"],
  "goal.of": ["{goal} এর মধ্যে {saved} জমেছে", "{saved} saved of {goal}"],
  "goal.status.reached": ["লক্ষ্য পূরণ হয়েছে।", "You reached your goal."],
  "goal.status.started": [
    "মাত্র শুরু হলো। আগামী {months} মাস প্রতি মাসে {monthly} করে রাখুন।",
    "Just started. Save {monthly} a month for {months} months.",
  ],
  "goal.status.on_track": [
    "ঠিক পথে আছেন। বাকি {months} মাসে মাসে {monthly} করে জমান।",
    "On track. Save {monthly} a month for the remaining {months} months.",
  ],
  "goal.status.behind": [
    "এতদিনে {expected} জমার কথা ছিল। এখন থেকে মাসে {monthly} করে জমালে {months} মাসে পৌঁছাবেন।",
    "By now the plan was {expected}. Saving {monthly} a month from here gets you there in {months} months.",
  ],
  "goal.status.overdue": [
    "সময় শেষ হয়েছে, এখনো {remaining} বাকি। নতুন সময় ধরে আবার হিসাব করতে পারেন।",
    "The time is up with {remaining} still to go. You can check the goal again with more months.",
  ],
  "goal.add": ["জমার হিসাব লিখুন (৳)", "Record money you saved (৳)"],
  "goal.addSubmit": ["যোগ করুন", "Add"],
  "goal.addError": ["০ এর বেশি একটি পরিমাণ লিখুন।", "Enter an amount above zero."],
  "goal.manual": [
    "আপনি নিজে যেখানে জমিয়েছেন তার হিসাব এখানে লিখুন। অ্যাপ টাকা সরায় না বা দেখে না।",
    "Note what you set aside yourself. The app does not move or check the money.",
  ],
  "goal.undoLast": ["শেষ {amount} বাদ দিন", "Remove the last {amount}"],
  "goal.remove": ["লক্ষ্য মুছুন", "Remove goal"],
  "goal.removed": ["লক্ষ্য মুছে ফেলা হয়েছে।", "Goal removed."],

  /* Spending */
  "spending.title": ["কোথায় খরচ হলো", "Where your money went"],
  "spending.subtitle": ["{date} পর্যন্ত গত {count} দিনের লেনদেন।", "Your last {count} days, up to {date}."],
  "spending.subtitlePlain": ["সাম্প্রতিক লেনদেন আর ফি।", "Recent transactions and fees."],
  "spending.categories": ["সবচেয়ে বেশি খরচ", "Biggest categories"],
  "spending.other": ["বাকি সব", "Everything else"],
  "spending.total": ["মোট খরচ", "Total spent"],
  "spending.fees": ["ক্যাশ-আউট ফি", "Cash-out fees"],
  "spending.noCashOut": [
    "এই সময়ে কোনো ক্যাশ-আউট নেই, তাই ফিও লাগেনি।",
    "No cash-outs in this period, so no cash-out fees.",
  ],
  "spending.feeLine": [
    "{count} বার ক্যাশ-আউট, মোট {volume}। ফি {rate}% হারে (ডেমোর ধরা হার)।",
    "{count} cash-outs, {volume} in total, at a {rate}% fee (the rate assumed in this demo).",
  ],
  "spending.feePaid": ["ফি দিয়েছেন", "Fee paid"],
  "spending.feeAlternative": ["{channel} করলে ফি", "Fee by {channel}"],
  "spending.feeSaving": ["সর্বোচ্চ বাঁচাতে পারতেন", "Most you could have kept"],
  "spending.feeAssumed": [
    "সব ক্যাশ-আউট বদলানো যায় না। {range} বদলালে {low} থেকে {high} বাঁচত — এটি ধরে নেওয়া হার, মাপা ফল নয়।",
    "Not every cash-out can move. Switching {range} of them would keep {low} to {high}. That share is an assumption, not a measured result.",
  ],
  "spending.qr": ["দোকানে বাংলা কিউআরে দিলে গ্রাহকের কোনো ফি লাগে না।", "Paying a shop by Bangla QR costs the customer nothing."],
  "spending.qrEligible": [
    "আপনার {count}টি ক্যাশ-আউট (মোট {volume}) {cap} সীমার মধ্যে ছিল। দোকানে খরচের জন্য হলে সরাসরি কিউআরে দেওয়া যেত।",
    "{count} of your cash-outs ({volume}) were within the {cap} limit. If they were for shopping, you could have paid by QR.",
  ],
  "spending.unusual": ["অস্বাভাবিক পেমেন্ট", "Unusual payments"],
  "spending.unusualNone": [
    "{count}টি পেমেন্ট দেখা হয়েছে, আপনার স্বাভাবিক ধরনের বাইরে কিছু নেই।",
    "{count} payments checked. Nothing out of your usual pattern.",
  ],
  "spending.unusualSome": [
    "{count}টি পেমেন্টের মধ্যে {flagged}টি আপনার স্বাভাবিক ধরনের বাইরে। আপনি চিনলে কিছু করতে হবে না।",
    "{flagged} of {count} payments look unlike your usual pattern. If you recognise them, there is nothing to do.",
  ],
  "spending.unusualNote": [
    "“অস্বাভাবিক” মানে আপনার নিজের সাম্প্রতিক পরিমাণ, সময় ও ব্যবধানের থেকে আলাদা। এই যাচাই সব ধরতে পারে না।",
    "“Unusual” means unlike your own recent amounts, times and gaps. This check does not catch everything.",
  ],
  "spending.switchTo": ["পরের বার {channel} ভাবতে পারেন", "Next time, consider {channel}"],
  "reason.possible_splitting": [
    "{cap} সীমার কাছাকাছি একই রকম পেমেন্ট অল্প সময়ের মধ্যে আবার হয়েছে।",
    "A similar payment close to the {cap} limit came shortly before.",
  ],
  "reason.large_merchant_payment": [
    "দোকানে {amount} — আপনার স্বাভাবিক পেমেন্টের চেয়ে অনেক বড়।",
    "A shop payment of {amount}, far above your usual size.",
  ],
  "reason.rapid_repeat": [
    "{minutes} মিনিটের মধ্যে প্রায় একই রকম আরেকটি পেমেন্ট হয়েছে।",
    "A very similar payment happened within {minutes} minutes.",
  ],
  "reason.off_hours": ["{clock} টায় হয়েছে, আপনার স্বাভাবিক সময়ের বাইরে।", "Made at {clock}, outside your usual hours."],
  "reason.large_amount": ["আপনার গড় পেমেন্টের প্রায় {ratio} গুণ।", "About {ratio} times your average payment."],
  "reason.unusual_timing": ["{clock} টায় আপনি সাধারণত লেনদেন করেন না।", "You do not usually pay at {clock}."],

  /* Tips */
  "tips.title": ["আপনার জন্য পরামর্শ", "Tips for you"],
  "tips.subtitle": [
    "আপনার লেনদেনের ধরন দেখে বাছাই করা। মানা না-মানা আপনার ইচ্ছা।",
    "Chosen from your own transaction pattern. Every one is optional.",
  ],
  "tips.because": ["কারণ: {reason}", "Because {reason}"],
  "tips.none": ["এখন আপনার জন্য আলাদা কোনো পরামর্শ নেই।", "Nothing in your transactions calls for a tip right now."],
  "tips.allHidden": ["সব পরামর্শ সরিয়ে রেখেছেন।", "You have put every tip aside."],
  "tips.try": ["চেষ্টা করব", "I will try this"],
  "tips.hide": ["আমার জন্য নয়", "Not for me"],
  "tips.trying": ["চেষ্টা করছেন", "You are trying this"],
  "tips.done": ["করে ফেলেছি", "Mark as done"],
  "tips.doneState": ["করে ফেলেছেন", "Done"],
  "tips.hiddenTitle": ["সরিয়ে রাখা পরামর্শ", "Tips you put aside"],
  "tips.stored": ["আপনার বাছাই এই ডিভাইসে মনে রাখা হয়।", "Your choices are remembered on this device."],

  /* Health coach */
  "health.title": ["আর্থিক স্বাস্থ্য", "Money health"],
  "health.subtitle": [
    "পাঁচটি অভ্যাস থেকে ১০০ এর মধ্যে একটি ধারণা। এটি ক্রেডিট স্কোর নয়।",
    "A reading out of 100 from five habits. It is not a credit score.",
  ],
  "health.outOf": ["{max} এর মধ্যে", "out of {max}"],
  "health.factors": ["কোন অভ্যাসে কত", "How each habit scored"],
  "health.points": ["{max} এ {points}", "{points} of {max}"],
  "health.nextStep": ["সবচেয়ে বেশি উন্নতির সুযোগ: {factor}", "Most room to improve: {factor}"],
  "health.next.spending": ["ফি আর ক্যাশ-আউট দেখুন", "See your fees and cash-outs"],
  "health.next.plan": ["সঞ্চয়ের লক্ষ্য ঠিক করুন", "Set a savings goal"],
  "health.next.forecast": ["আগামী ১৪ দিন দেখুন", "See the next 14 days"],
  "health.method": [
    "প্রতিটি অভ্যাস একটি ভালো ও একটি খারাপ সীমার মাঝে মাপা হয়, তারপর যোগ করা হয়। কোনো তথ্য না থাকলে সেই অভ্যাসে শূন্য ধরা হয়।",
    "Each habit is placed between a good and a bad value, then the points are added up. A habit with no data scores zero.",
  ],

  /* Consistency */
  "signal.title": ["লেনদেনের ধারাবাহিকতা", "How steady your money is"],
  "signal.subtitle": [
    "গত কয়েক মাসের লেনদেন কতটা নিয়মিত, তার তিন ধাপের একটি শিক্ষামূলক ধারণা।",
    "A three-step, educational reading of how regular your recent months look.",
  ],
  "signal.level": ["আপনার ধাপ", "Your level"],
  "signal.factors": ["যা সবচেয়ে বেশি প্রভাব ফেলেছে", "What moved it most"],
  "signal.improves": ["ধাপ বাড়িয়েছে", "Raised it"],
  "signal.weakens": ["ধাপ কমিয়েছে", "Lowered it"],
  "signal.cashCaveat": [
    "ক্যাশ-আউট এখানে ধাপ বাড়িয়েছে, কারণ বানানো ডেমো তথ্যে বেশি ক্যাশ তোলা মানুষরা একটু বেশি নিয়মিত ছিল। এটা ক্যাশ-আউট বাড়ানোর পরামর্শ নয়।",
    "Cash-outs raised the level because, in this made-up data, people who cash out more happened to be steadier. It is not advice to cash out.",
  ],
  "signal.improvements": ["এরপর যা করতে পারেন", "What you could do next"],
  "signal.auc": [
    "পরীক্ষায় দুজন মানুষের মধ্যে কে বেশি নিয়মিত, তা মডেল ১০০ বারে প্রায় {auc} বার ঠিক বলেছে (আন্দাজে বললে ৫০)।",
    "Given two people, the model picked the steadier one about {auc} times in 100 (guessing gets 50).",
  ],

  /* Feedback */
  "feedback.title": ["এটা কি কাজে লেগেছে?", "Was this useful?"],
  "feedback.understood": ["বুঝতে সহজ ছিল?", "Was it easy to understand?"],
  "feedback.optional": ["ইচ্ছা হলে", "Optional"],
  "feedback.yes": ["হ্যাঁ", "Yes"],
  "feedback.no": ["না", "No"],
  "feedback.send": ["মতামত দিন", "Send"],
  "feedback.sending": ["পাঠানো হচ্ছে…", "Sending…"],
  "feedback.thanks": ["ধন্যবাদ, আপনার মতামত পেয়েছি।", "Thank you. Your feedback was recorded."],
  "feedback.failed": ["মতামত পাঠানো গেল না। আবার চেষ্টা করুন।", "We could not send that. Please try again."],

  /* Metrics */
  "metrics.title": ["আমরা কীভাবে যাচাই করি", "How we test this"],
  "metrics.subtitle": [
    "যে মানুষদের তথ্য মডেল আগে দেখেনি, তাদের উপর পরীক্ষার ফল। যেখানে লক্ষ্য পূরণ হয়নি সেটাও এখানে আছে।",
    "Results on people the models had never seen, including where we missed our own targets.",
  ],
  "metrics.synthetic": [
    "সব সংখ্যা বানানো তথ্যের উপর: {users} জন মানুষ, {transactions}টি লেনদেন। আসল মানুষের ক্ষেত্রে ফল আলাদা হতে পারে।",
    "All of this is measured on made-up data: {users} people and {transactions} transactions. Real people may give different results.",
  ],
  "metrics.verdicts": ["এক নজরে", "At a glance"],
  "metrics.met": ["লক্ষ্য পূরণ", "Met"],
  "metrics.missed": ["লক্ষ্য পূরণ হয়নি", "Missed"],
  "metrics.verdict.forecast": [
    "১৪ দিনের খরচের অনুমানে ভুল সাধারণ গড়ের চেয়ে {percent}% কম।",
    "The 14-day spending estimate has {percent}% less error than a simple average.",
  ],
  "metrics.verdict.fairness": [
    "{rows}টি দলভিত্তিক তুলনার {outside}টিতে পার্থক্য {target}% সীমার বেশি।",
    "{outside} of {rows} group comparisons differ by more than our {target}% limit.",
  ],
  "metrics.verdict.goals": [
    "{plans}টি পরীক্ষার লক্ষ্যের মধ্যে পরিকল্পনা {recommended}টিতে হ্যাঁ বলেছে, তার {reached}টি ধরে রাখা গেছে। নাগালের মধ্যে থাকা আরও {missed}টি লক্ষ্যে না বলেছে।",
    "The planner said yes to {recommended} of {plans} test goals, and {reached} of those were kept up with. It also said no to {missed} goals that were within reach.",
  ],
  "metrics.forecast": ["১৪ দিনের পূর্বাভাস", "14-day forecast"],
  "metrics.forecastNote": [
    "গড় ভুল, টাকায়। যত কম তত ভালো।",
    "Average error in taka. Lower is better.",
  ],
  "metrics.flow.inflow": ["আসা টাকা", "Money in"],
  "metrics.flow.outflow": ["যাওয়া টাকা", "Money out"],
  "metrics.flow.net": ["পার্থক্য", "Net"],
  "metrics.model": ["আমাদের মডেল", "Our model"],
  "metrics.baseline": ["সাধারণ নিয়ম", "Simple rule"],
  "metrics.range": ["পূর্বাভাসের সীমা", "Forecast range"],
  "metrics.rangeCovered": ["আসল ব্যালেন্স সীমার ভেতরে ছিল", "Real balance fell inside the range"],
  "metrics.rangeFloor": ["ব্যালেন্স নিচের সীমার উপরে ছিল", "Balance stayed above the lower edge"],
  "metrics.rangeWidth": ["সীমার চওড়া (মাঝারি)", "Typical width of the range"],
  "metrics.target": ["লক্ষ্য {value}", "target {value}"],
  "metrics.withoutModel": ["মডেল ছাড়া {value}", "{value} without the model"],
  "metrics.rangeBasis": [
    "{users} জনের {windows}টি সময়কালে মাপা।",
    "Measured over {windows} periods from {users} people.",
  ],
  "metrics.anomaly": ["অস্বাভাবিক পেমেন্ট ধরা", "Spotting unusual payments"],
  "metrics.anomalyNote": [
    "তুলনা একটি নির্দিষ্ট টাকার সীমার সাথে। খুব বড় অঙ্কের পেমেন্ট ধরতে সেই সাধারণ নিয়মই এখনো ভালো।",
    "Compared with a fixed taka limit. That simple rule is still better at catching unusually large amounts.",
  ],
  "metrics.anomaly.precision": ["যা ধরেছে তার মধ্যে সত্যি", "Flags that were right"],
  "metrics.anomaly.recall": ["সত্যিকারের কতটা ধরেছে", "Real cases caught"],
  "metrics.anomaly.f1": ["দুটো মিলিয়ে (F1)", "Both combined (F1)"],
  "metrics.anomaly.auc": ["আলাদা করার ক্ষমতা (AUC, ০.৫ = আন্দাজ)", "Telling them apart (AUC, 0.5 = guessing)"],
  "metrics.signal": ["ধারাবাহিকতার ধাপ", "Consistency level"],
  "metrics.fairness": ["সবার জন্য সমান কি না", "Is it equally good for everyone?"],
  "metrics.fairnessBody": [
    "ভুলের পরিমাণ মেলানো হয় সবচেয়ে ভালো ফল পাওয়া দলের সাথে, আর হার মেলানো হয় সবার গড়ের সাথে। আমাদের সীমা {target}%। সবচেয়ে বড় পার্থক্য {worst}%। {excluded}টি দল বাদ পড়েছে, কারণ তাতে {min} জনের কম মানুষ ছিল।",
    "Errors are compared with the best-served group, and shares with everyone together. Our limit is {target}%; the largest gap is {worst}%. {excluded} groups were left out because they had fewer than {min} people.",
  ],
  "metrics.showing": ["{total}টির মধ্যে {shown}টি দেখানো হচ্ছে", "Showing {shown} of {total}"],
  "metrics.onlyOutside": ["শুধু সীমার বাইরেরগুলো", "Only those outside the limit"],
  "metrics.group": ["দল", "Group"],
  "metrics.measure": ["কী মাপা হয়েছে", "Measure"],
  "metrics.value": ["ফল", "Result"],
  "metrics.gap": ["পার্থক্য", "Gap"],
  "metrics.outside": ["সীমার বাইরে", "Outside"],
  "metrics.goals": ["পরিকল্পনা হ্যাঁ বললে কি লক্ষ্য ধরে রাখা যায়?", "When the planner says yes, does it hold?"],
  "metrics.goalsBody": [
    "আগের দুটি মাসের শেষে পরিকল্পনা করে পরের দুই মাসের সঙ্গে মেলানো হয়েছে। লক্ষ্য ছিল মাসিক আয়ের ২%, ৫% ও ১০%। হ্যাঁ মানে নিশ্চিত নয়: কিছু লক্ষ্য ধরে রাখা যায়নি, আবার নাগালের মধ্যে থাকা অনেক লক্ষ্যেও পরিকল্পনা না বলেছে। এগুলো তৈরি করা তথ্য, তাই পরিকল্পনা কাউকে জমাতে সাহায্য করে কি না তা এতে বোঝা যায় না।",
    "We asked the planner at two past month ends and checked the two months that followed, for goals of 2%, 5% and 10% of monthly income. A yes is not a promise: some goals did not hold, and the planner also turned down many that were within reach. The data is simulated, so this cannot show whether a plan helps someone save.",
  ],
  "metrics.goalsPlanner": ["আমাদের পরিকল্পনা", "Our planner"],
  "metrics.goalsNaive": ["গড় মাস ধরে, নিরাপত্তার টাকা ছাড়া", "Average month, no safety buffer"],
  "metrics.goalsReachable": ["নাগালের মধ্যে থাকা লক্ষ্য", "Goals within reach"],
  "metrics.goalsReachableRow": ["{plans}টির মধ্যে {reachable}টি", "{reachable} of {plans}"],
  "metrics.goalsRow": ["{recommended}টিতে হ্যাঁ, {reached}টি ধরে রাখা গেছে", "{recommended} said yes, {reached} kept up"],
  "metrics.usage": ["এই অ্যাপের ব্যবহার", "Use of this app"],
  "metrics.usageNone": [
    "এখনো কেউ ব্যবহার করেননি বা মতামত দেননি, তাই দেখানোর মতো কিছু নেই।",
    "Nobody has used or rated the app yet, so there is nothing to show.",
  ],
  "metrics.usage.helpful": ["কাজে লেগেছে বলেছেন", "Said it was useful"],
  "metrics.usage.understood": ["সহজ মনে হয়েছে", "Found it easy to understand"],
  "metrics.usage.accepted": ["পরামর্শ চেষ্টা করেছেন", "Tips tried"],
  "metrics.usage.completed": ["পরামর্শ করে ফেলেছেন", "Tips done"],
  "metrics.usage.plans": ["লক্ষ্যের হিসাব", "Goals checked"],
  "metrics.usage.forecasts": ["পূর্বাভাস দেখা", "Forecast views"],
  "metrics.usage.outOf": ["{total} এর মধ্যে {count}", "{count} of {total}"],
  "metrics.savings": ["ফি কমালে কত বাঁচত", "What lower fees could save"],
  "metrics.savingsBody": [
    "সব ক্যাশ-আউট সস্তা মাধ্যমে গেলে জনপ্রতি মাসে গড়ে {full}। ২০–৫০% বদলাবে ধরে নিলে {low} থেকে {high}। এটি হিসাব, মাপা ফল নয়।",
    "If every cash-out moved to a cheaper channel: {full} per person a month on average. Assuming 20–50% move: {low} to {high}. This is arithmetic, not a measured result.",
  ],
} as const satisfies Record<string, readonly [bn: string, en: string]>;

export type MessageKey = keyof typeof messages;
