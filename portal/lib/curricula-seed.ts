import type { Curriculum, CurriculumStep, ItemKind } from './curriculum'
import type { Flashcard, QuizQuestion } from './learning'

/**
 * Starter curricula. Admins install these from Admin -> Curricula, then edit them freely there.
 * Demo mode reads them straight from this file.
 */

type SeedItem = { kind: ItemKind; label: string; detail?: string; link_url?: string }
type SeedStep = Omit<CurriculumStep, 'id' | 'curriculum_id' | 'position' | 'items'> & { items: SeedItem[] }
export type SeedCurriculum = Omit<Curriculum, 'id' | 'created_at' | 'updated_at' | 'steps'> & { steps: SeedStep[] }

const get = (label: string, detail?: string, link_url?: string): SeedItem => ({ kind: 'get', label, detail, link_url })
const act = (label: string, detail?: string, link_url?: string): SeedItem => ({ kind: 'do', label, detail, link_url })
const learn = (label: string, detail?: string, link_url?: string): SeedItem => ({ kind: 'learn', label, detail, link_url })
const card = (front: string, back: string): Flashcard => ({ front, back })
const q = (question: string, options: string[], answer: number, why: string): QuizQuestion => ({ q: question, options, answer, why })

const L1 = 'Level 1 · Build a fundable company'
const L2 = 'Level 2 · Raise capital with stock'
const L3 = 'Level 3 · Private placements, funds and going public'

export const FUNDING_PATH: SeedCurriculum = {
  slug: 'scratch-to-pubco',
  title: 'Scratch to PubCo: The Corporate Funding Path',
  tagline: 'Build a company lenders trust, fund it in three levels, and grow it toward investors and an exit.',
  overview: [
    'This path follows the three-level funding strategy taught by Derek Whitehead (Economic Masonry) in his second Digital Social Hour interview, step by step. "Scratch to PubCo" means taking a business from nothing all the way to a publicly traded company, or anywhere in between.',
    'Level 1: build a corporation that looks established and low-risk to lenders, then get business credit cards, lines and loans. Level 2: raise money by selling stock under the JOBS Act. Level 3: private placements, funds and, for some, going public or selling the company.',
    'Every step has a short lesson, a checklist of exactly what to get and do, flashcards and a quiz. Where the interview says something that is wrong or that could get you in legal trouble, the step tells you plainly and shows the honest way to reach the same goal. Your consultant will tailor each step to you.',
  ].join('\n\n'),
  disclaimer:
    'General education, not legal, tax, securities or financial advice. Every number and rule here can change, and lenders and states differ. Never give a lender, investor or government office information that is false or misleading: that can be a federal crime even when a coach told you it was "just game." Work with a licensed CPA, a business attorney, and a securities attorney before any stock offering.',
  published: true,
  self_enroll: true,
  sort_order: 0,
  steps: [
    // ---------------- Orientation ----------------
    {
      section: 'Start here',
      title: 'The mindset: get money to do business',
      summary: 'Why the strategy borrows to build instead of working to save, and what that really costs.',
      minutes: 8,
      lesson: [
        'The core idea of the interview: "We get money to do business. We don\'t do business to get money." Instead of saving for years to buy a second truck, you build a company that banks will lend to, and use borrowed capital to grow faster.',
        'Derek frames the bank and the IRS as partners. When you report and pay taxes on real income, you get a record (returns and IRS transcripts) that lenders trust. Lenders lend more to businesses that show real, taxed income over time.',
        'Borrowing is a tool, not free money. Every dollar borrowed has to be repaid with interest, and most small-business credit requires a personal guarantee, so you are on the hook if the business cannot pay. "Use credit and don\'t let credit use you" is the most important line in the whole interview.',
        'He also says you should never "fall in love with a business" because a business cannot love you back, and that businesses are built to be sold. That means keeping clean books, real assets and real revenue, because those are what a buyer, a lender or an investor pays for.',
        'The path has three levels. Level 1 builds the company and gets business credit, roughly up to the low millions for a strong file. Level 2 raises money with stock through crowdfunding. Level 3 is private placements, funds and public markets. Most people spend years in Level 1, and that is normal.',
      ],
      cards: [
        card('The core rule of this path', 'Get money to do business, rather than do business to get money.'),
        card('Why pay taxes on your real income?', 'Tax returns and IRS transcripts are the proof of income lenders trust most.'),
        card('Personal guarantee (PG)', 'Your promise to repay the business debt personally if the business cannot.'),
        card('"Use credit, don\'t let credit use you"', 'Borrow only with a plan for what the money does and how it is repaid.'),
        card('The three levels', '1: build the company and business credit. 2: crowdfunding with stock. 3: private placements, funds, going public.'),
      ],
      quiz: [
        q('What do most lenders use to confirm a business\'s income?', ['Social media followers', 'Tax returns and IRS transcripts', 'A verbal promise', 'The business name'], 1, 'Lenders can pull IRS transcripts to confirm what you reported. Taxed income is the strongest proof.'),
        q('Borrowed business money is…', ['Free if the business is a corporation', 'Debt that must be repaid, often personally guaranteed', 'Only repaid if the business succeeds', 'Not real money'], 1, 'Most small-business credit carries a personal guarantee. If the business cannot pay, you can.'),
        q('Why does the interview say a business is "built to sell"?', ['So you can walk away from debt', 'Because real assets and revenue are what buyers and lenders value', 'Because selling is required by law', 'It does not matter'], 1, 'Clean books, assets and revenue raise the company\'s value to lenders, investors and buyers.'),
      ],
      caution: 'Nothing in this path makes debt disappear. If a plan only works when you never repay, or when the bank never finds out something, it is not a strategy, it is fraud.',
      items: [
        learn('Watch or read the interview this path is based on', 'Derek Whitehead on Digital Social Hour (second appearance). Note the three levels as you watch.'),
        act('Write your goal in one sentence', 'How much capital, for what, by when. Example: "$75K to buy two vans for my detailing business by June."'),
        act('Write how the money will be repaid', 'Which revenue pays it back, and how long it takes. This becomes your use-of-funds plan later.'),
        act('Pull your personal credit reports from all three bureaus', 'Most business credit still checks your personal file and asks for a personal guarantee.', 'https://www.annualcreditreport.com'),
        act('Book your strategy call with your consultant', 'Bring your goal, repayment plan and reports.'),
      ],
    },
    {
      section: 'Start here',
      title: 'Fact check: myths from the interview',
      summary: 'Some stories in the interview are motivating but not true. Know which ones before you rely on them.',
      minutes: 8,
      lesson: [
        '"A corporation is a special purpose entity made just for getting money." A corporation is a legal person that can own property, sign contracts and borrow. A special purpose entity (SPE) is something narrower: a company set up for one project, often to isolate risk in big financings. Any business can borrow; no entity type is magic.',
        '"Corporations are under water law, people are under moral law, like pirates in neutral waters." This is not a real legal concept. Corporations follow the same state and federal laws you do, and the people running them can be personally prosecuted for fraud. Ideas like this come from "sovereign citizen" folklore and have lost in court many times.',
        '"The United States is a corporation out of Delaware, which is why you can\'t vote." Also false. The U.S. is a sovereign nation under the Constitution, and citizens do vote. Treat any coach who leans on these ideas with extra caution.',
        '"Banks lend $1,000 and get $10,000 on their books, 10 to 1." The Federal Reserve\'s reserve requirement has been 0% since March 2020. Banks do create deposits when they lend, but they are limited by capital rules and by the risk of losses, which is exactly why they check your file so carefully.',
        '"You have unlimited free stock as your inheritance." A corporation can authorize shares in its articles, and creating them costs little. But shares are only worth what someone pays for them, and selling them to investors is regulated by securities law. More shares split the same company into more pieces.',
        'What is solid in the interview: build a real, consistent business identity; build business credit separately from personal; pay taxes; keep good records; work with a CPA and a securities attorney. The rest of this path focuses on those.',
      ],
      cards: [
        card('Current Federal Reserve reserve requirement', '0%, since March 26, 2020'),
        card('"Water law" for corporations', 'Not a real legal concept. Corporations and their officers follow ordinary law.'),
        card('Special purpose entity (SPE)', 'A company set up for one narrow purpose, often to isolate risk. Not a special money-getting tool.'),
        card('Is "unlimited stock" free money?', 'No. Shares only have value if someone pays for them, and selling them is regulated.'),
        card('Can corporate officers be prosecuted for fraud?', 'Yes. The corporation does not shield people from criminal liability.'),
      ],
      quiz: [
        q('What is the Federal Reserve\'s reserve requirement today?', ['10%', '9%', '0%', '50%'], 2, 'The Fed cut reserve requirements to 0% in March 2020. Capital rules and risk now limit lending.'),
        q('If a corporation lies on a loan application, who can be held responsible?', ['Nobody, it is the corporation', 'Only the bank', 'The people who made the false statements', 'Only the registered agent'], 2, 'Officers and owners who make false statements to lenders can face personal civil and criminal liability.'),
        q('Issuing more shares of the same company…', ['Creates value from nothing', 'Splits ownership into more pieces', 'Is never regulated', 'Pays off debt'], 1, 'More shares means each share is a smaller slice. Value comes from the business, not the paper.'),
        q('Which idea from the interview is solid advice?', ['Corporations are under water law', 'Keep a consistent business identity and pay your taxes', 'The U.S. is a Delaware corporation', 'Stock is free money'], 1, 'Identity, separate business credit, taxes and good records are the reliable parts.'),
      ],
      caution: 'If anyone sells you a program built on "water law," "the U.S. is a corporation," or "secret rules for the 15%," slow down and get a second opinion from a licensed attorney or CPA.',
      items: [
        learn('Know why "water law" and "the U.S. is a corporation" are myths'),
        learn('Know the current reserve requirement (0%) and why banks still check your file', undefined, 'https://www.federalreserve.gov/monetarypolicy/reservereq.htm'),
        learn('Understand that shares have value only when the business does'),
      ],
    },

    // ---------------- Level 1 ----------------
    {
      section: L1,
      title: 'Choose your entity: C-corp, S-corp or LLC',
      summary: 'Why the strategy uses a C corporation, and what each choice really means.',
      minutes: 9,
      lesson: [
        'The interview recommends a C corporation as the "mama corp," because it can issue stock to unlimited investors, which you need for Levels 2 and 3. That part is right: venture investors, crowdfunding at scale and public markets usually expect a C-corp.',
        'Some details in the interview are off. An S corporation is not a different kind of company; it is a tax election that a corporation (or LLC) makes with the IRS. S-corps can have at most 100 shareholders, only one class of stock, and generally only U.S. individual owners, which is why investors usually avoid them.',
        'An LLC is not "only for trucking or dangerous things." LLCs are flexible, protect owners from business debts, and can build business credit and get loans. Many funded small businesses are LLCs. You can convert an LLC to a C-corp later when you raise equity.',
        'C-corps pay tax at the company level and owners pay again on dividends ("double taxation"). Derek says not to worry about it and to let your CPA handle it. Do let your CPA handle it, but decide with them before you form, because switching later costs money.',
        'The interview says you can buy a "corporate kit" for about $125 on Amazon. A kit is a binder with a seal and blank stock certificates. It is optional and does not form your company; the state filing does. It is useful for keeping minutes and records.',
        'Delaware, Wyoming and Nevada are popular, but if you operate in your home state you will usually register there too. Ask your attorney whether a home-state corporation is simpler.',
      ],
      cards: [
        card('Why the strategy uses a C-corp', 'It can issue stock to unlimited investors, needed for crowdfunding, private placements and going public.'),
        card('S-corp', 'A tax election, not a company type. Max 100 shareholders, one class of stock.'),
        card('Can an LLC build business credit?', 'Yes. LLCs can build credit and get loans.'),
        card('Double taxation', 'C-corp pays tax on profit; owners pay again on dividends.'),
        card('Corporate kit', 'Optional binder, seal and stock certificates. The state filing forms the company, not the kit.'),
      ],
      quiz: [
        q('What is an S corporation?', ['A separate kind of company for investors', 'A tax election with the IRS', 'A company only for trucking', 'A public company'], 1, 'S status is an IRS tax election. It limits owners to 100 and one class of stock.'),
        q('Why do equity investors usually prefer C-corps?', ['They avoid all taxes', 'They can have unlimited shareholders and classes of stock', 'They need no paperwork', 'They are cheaper to run'], 1, 'Unlimited shareholders and preferred stock make C-corps the standard for raising equity.'),
        q('Does buying a corporate kit form your corporation?', ['Yes', 'No, the state filing does', 'Only in Delaware', 'Only with a seal'], 1, 'The articles filed with the state create the company. The kit is a record book.'),
        q('Who should help you decide your entity and tax setup?', ['Anyone online', 'A CPA and a business attorney', 'Your bank teller', 'Nobody, it does not matter'], 1, 'Entity and tax choices are expensive to undo. Decide with professionals first.'),
      ],
      caution: 'Do not pick an entity because a video said so. Your taxes, state, partners and plans for investors all change the answer.',
      items: [
        act('Meet a CPA about entity and tax setup', 'Ask: C-corp vs LLC vs S election for my plans, double taxation, payroll and estimated taxes.'),
        act('Decide your state of incorporation with an attorney', 'Home state vs Delaware/Wyoming, and where you need to register to do business.'),
        get('A corporate kit or digital minute book (optional)', 'Seal, stock ledger, stock certificates and a place for minutes. About $100–$150.'),
        learn('Know the difference between an LLC, a C-corp and an S election'),
      ],
    },
    {
      section: L1,
      title: 'Name and industry code',
      summary: 'Pick a name that does not box you in, and describe your business consistently everywhere.',
      minutes: 6,
      lesson: [
        'Banks classify businesses with industry codes: SIC codes (older) and NAICS codes (newer). Lenders treat some industries as higher risk, such as trucking, restaurants, cannabis and some cash-heavy businesses, and may lend less to them.',
        'Derek\'s advice is to give the corporation a neutral name like "ABC Inc." instead of "Ellis Trucking LLC," the way Sony, Apple and Starbucks do not describe their products. A broad name gives you room to grow into other lines of business.',
        'Your industry code must describe what the business actually does. You can choose the most accurate code at the right level of detail, for example a broad management or technology code for a real holding company. Choosing a code just to hide a risky business from a lender is misrepresentation.',
        'The interview\'s best point here is consistency. People name the company "ABC Inc." and then tell the IRS on the EIN form that they do trucking, then list something else with the bank. Lenders compare every source. Use the same name, address, phone and business description everywhere.',
      ],
      cards: [
        card('SIC / NAICS code', 'Industry codes lenders use to classify what your business does'),
        card('Why a neutral name?', 'Room to grow into other lines of business, and no built-in label'),
        card('Rule for your industry code', 'It must truthfully describe what the business does'),
        card('The consistency rule', 'Same name, address, phone and description on state filing, EIN, bank and bureaus'),
      ],
      quiz: [
        q('Which choice is honest and helpful?', ['Picking a "safe" code for a trucking company', 'Using the most accurate code for what you do, everywhere', 'Using different descriptions with each lender', 'Leaving the industry blank'], 1, 'Accurate and consistent beats clever. Mismatches look like risk or fraud.'),
        q('Why does the interview recommend a broad company name?', ['It is required by law', 'It avoids boxing you into one industry', 'It hides your owners', 'It lowers taxes'], 1, 'A neutral name lets one company grow into many activities.'),
        q('Where must your business description match?', ['Only on your website', 'State filing, EIN, bank, and business bureaus', 'Nowhere', 'Only on tax returns'], 1, 'Lenders cross-check sources. Matching data is a sign of a real, organized business.'),
      ],
      caution: 'Misstating your industry to qualify for a loan can be treated as a false statement to a lender. Pick the accurate code; if your industry is high-risk, plan for it with your consultant instead of hiding it.',
      items: [
        act('Choose a business name and check it is available', 'Search your state\'s business registry and the USPTO trademark database.'),
        act('Find the NAICS code that truthfully fits your business', 'Write down the code and a one-sentence business description to reuse everywhere.', 'https://www.census.gov/naics/'),
        get('A domain name and an email address on that domain', 'you@yourcompany.com looks established; a free email address does not.'),
        act('Save a "business identity sheet"', 'Exact legal name, address, phone, NAICS/SIC, description. Copy from it every time you fill out a form.'),
      ],
    },
    {
      section: L1,
      title: 'Form the corporation and its paperwork',
      summary: 'Articles, officers, registered agent, EIN and a good-standing certificate.',
      minutes: 10,
      lesson: [
        'Articles of incorporation are the company\'s birth certificate: who it is, how many shares it may issue, and that it will follow the law. You file them with the state. Then the board adopts bylaws and an organizational resolution, appoints officers and issues the founders\' shares.',
        'Derek says a corporation with one person in every role "looks like a rookie," like his story of being the greeter, cook, waiter and maintenance man at his first restaurant. A typical setup is a president, a vice president and a secretary. Many states let one person hold every office, so this is about looking organized, not a legal requirement.',
        'Only list officers who really serve and agree to it. Listing a relative or friend who does nothing, or a made-up person, misleads lenders, and every officer can take on duties and liability.',
        'A registered agent receives legal papers and state mail for the company at a fixed address during business hours. Using a professional registered agent service keeps your home address off public filings and makes sure nothing important is missed.',
        'An EIN is the company\'s tax ID, like a Social Security number for the business. It is free from the IRS. Use the same name, address and business description you chose.',
        'A certificate of good standing is the state\'s proof your company is current on filings and fees. Derek\'s tip is solid: lenders often want one issued in the last few months, so order a fresh one (he says within 6 months) before you apply.',
      ],
      cards: [
        card('Articles of incorporation', 'The state filing that creates the corporation, its "birth certificate"'),
        card('Bylaws', 'The internal rules for running the corporation'),
        card('Three common officers', 'President, vice president and secretary'),
        card('Registered agent', 'Receives legal papers and state mail for the company'),
        card('EIN cost from the IRS', 'Free'),
        card('Good-standing certificate', 'State proof the company is current. Keep a recent one (within about 6 months) for lenders.'),
      ],
      quiz: [
        q('What creates the corporation?', ['Getting an EIN', 'Filing articles of incorporation with the state', 'Opening a bank account', 'Buying a corporate kit'], 1, 'The state filing creates it. The EIN and bank account come after.'),
        q('Is it OK to list a friend as vice president if they do nothing?', ['Yes, it looks better', 'No, list only people who really serve and agree to it', 'Only on weekends', 'Only in Delaware'], 1, 'Officers have real duties and liability. Fake or nominal officers mislead lenders.'),
        q('Why keep a recent good-standing certificate?', ['It lowers taxes', 'Lenders want current proof the company is in good standing', 'It is your EIN', 'It replaces your articles'], 1, 'An old certificate cannot show the company is still current.'),
        q('What does a registered agent do?', ['Files your taxes', 'Receives legal papers and state mail for the company', 'Approves loans', 'Owns the shares'], 1, 'The agent is the official contact for service of process and state notices.'),
      ],
      caution: 'Federal beneficial-ownership reporting rules (FinCEN BOI) have changed several times since 2024. Ask your attorney what applies to your company today.',
      items: [
        get('Articles of incorporation, filed with your state', 'Note the date filed and the number of authorized shares.'),
        get('Bylaws and an organizational board resolution', 'Your attorney or formation service can provide templates.'),
        act('Appoint your officers', 'President, VP and secretary if you have real people for each role; otherwise one person may hold all offices where your state allows.'),
        act('Issue founder shares and record them in the stock ledger'),
        get('A registered agent service', 'Keeps your home address off public records and catches legal mail.'),
        get('Your EIN from the IRS (free)', 'Apply only at IRS.gov. Download and save the confirmation letter (CP 575).', 'https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number'),
        get('A certificate of good standing issued within the last 6 months', 'Re-order before every major application.'),
        act('Set a calendar reminder for your state annual report and fee', 'Missing it can cost you good standing.'),
      ],
    },
    {
      section: L1,
      title: 'Business identity: the data points',
      summary: 'A real address, real phone, real bank account, all matching. Lenders check.',
      minutes: 8,
      lesson: [
        'Derek calls these "data points": the things a person has that the company should have too. A place to stay (address), a phone number, a registered agent, a bank account, and credit history.',
        'Address: lenders and bureaus can look up your address and see whether it is a home, a mailbox store or a virtual office. A real office or shared workspace with a written lease is strongest. A lease can also let a lender skip a site visit on a larger loan.',
        'The interview says to use "the highest zip code you can get" because "banks don\'t lend to the hood." Lending discrimination by neighborhood (redlining) is illegal, but location can still affect underwriting and it is real that many communities have been underserved. Use an address where your business genuinely operates. Renting a mailbox in a wealthy area to look like you are there can be treated as misrepresentation.',
        'Phone: a dedicated business number listed under the company name in directory listings (411). Derek warns against Google Voice and other VoIP numbers; some lenders flag them, though many legitimate businesses use VoIP today. What matters most is that the number is the company\'s, is listed, and is answered in the company name.',
        'Bank account: open a business checking account in the company\'s name with your formation documents. Never mix personal and business money; mixing is one of the main reasons courts "pierce the corporate veil" and hold owners personally liable.',
        'Web presence: a simple website on your own domain and a Google Business Profile help verify you are real.',
      ],
      cards: [
        card('Strongest business address', 'A real office or shared workspace with a written lease'),
        card('Why a lease helps on big loans', 'It proves the location and may let the lender skip a site visit'),
        card('411 listing', 'Your business phone listed under the company name in directory assistance'),
        card('Piercing the corporate veil', 'A court holds owners personally liable, often because they mixed personal and business money'),
        card('Redlining', 'Illegal discrimination in lending based on neighborhood'),
      ],
      quiz: [
        q('Which address is strongest for a fundable business?', ['A home address', 'A mailbox store', 'A real office or shared workspace with a lease', 'No address'], 2, 'A leased space where the business operates is verifiable and credible.'),
        q('What is the best way to protect the corporate veil?', ['Use personal and business money interchangeably', 'Keep a separate business bank account and records', 'Skip annual reports', 'Name a fake officer'], 1, 'Separate money and records are the core of keeping the company separate from you.'),
        q('Renting an address you never use to look wealthier…', ['Is smart game', 'Can be treated as misrepresenting your business', 'Is required by banks', 'Raises your PAYDEX'], 1, 'Use an address where you genuinely operate.'),
      ],
      caution: 'Every data point must be true. The goal is a business that is real and verifiable, not one that only looks real.',
      items: [
        get('A business address where you actually operate', 'Office, suite or shared workspace. Get a written lease.'),
        get('A dedicated business phone number', 'Answered in the company name.'),
        act('List the phone and address in 411 / directory listings'),
        get('A business checking account in the company name', 'Bring your articles, EIN letter, good-standing certificate, bylaws or resolution, and photo ID.'),
        get('A simple website and a Google Business Profile', 'Same name, address and phone as everywhere else.'),
        act('Check every record matches your identity sheet', 'State filing, IRS, bank, registered agent, website and listings.'),
      ],
    },
    {
      section: L1,
      title: 'Time in business and "aged corporations"',
      summary: 'Why lenders want history, and the real risks of buying a shelf corporation.',
      minutes: 7,
      lesson: [
        'Lenders like history. The interview says banks will not consider good money until a company has about two and a half tax years, and suggests buying an "aged" or shelf corporation between 3 and 8 or 9 years old, since an old company with no financials looks like "a poor business person."',
        'Buying a shelf corporation is legal. Treating its age as your own operating history is where people get in trouble. Lenders ask when you acquired or began running the business, look at ownership changes, and want revenue and tax returns for the years you claim. A company that sat dormant has no operating history to show.',
        'Saying "in business since 2018" on an application when you bought the shell last month and it never operated is a false statement. Disclose the acquisition date and the real operating history.',
        'Derek also warns that cheap shelf companies often come with no data points, just paperwork. That is true, and the market for aged companies has many scams. If you consider one, have an attorney check its filings, liabilities, tax status and good standing before you pay.',
        'The honest route to time in business is simple: form your company now, operate it, file taxes every year, and start building credit from day one. Every month counts.',
      ],
      cards: [
        card('Shelf (aged) corporation', 'A company formed earlier and left inactive, sold to a new owner'),
        card('Is buying one legal?', 'Yes. Misrepresenting its age as your operating history is not.'),
        card('What lenders check about time in business', 'Acquisition date, ownership changes, revenue and tax returns for those years'),
        card('Honest way to build time in business', 'Form now, operate, file taxes yearly, build credit from day one'),
      ],
      quiz: [
        q('You bought a dormant 2019 corporation last month. On an application, "time in business" should be…', ['2019', 'The date you acquired it and its real operating history', 'Whatever gets approved', 'Left blank'], 1, 'Disclose when you acquired it and what it actually did. Anything else misleads the lender.'),
        q('Before buying a shelf company you should…', ['Pay quickly before it sells', 'Have an attorney check its filings, liabilities and tax status', 'Rename it immediately', 'Skip the paperwork'], 1, 'Old companies can carry old debts, tax problems or lost good standing.'),
        q('Why does a dormant old company impress lenders less than people think?', ['It has no revenue or tax history for those years', 'Lenders cannot see the age', 'Old companies cannot borrow', 'It always has bad credit'], 0, 'Age without operations or returns shows nothing about how you run a business.'),
      ],
      caution: 'Never state a "time in business" you did not have. If you buy an existing company, disclose it.',
      items: [
        learn('Know why lenders want operating history, not just a formation date'),
        act('Decide with your consultant: start fresh or buy an existing company', 'If buying, budget for an attorney review.'),
        act('If buying: get an attorney review before paying', 'Filings, liabilities, tax status, good standing, UCC liens.'),
        act('Write the true formation date, acquisition date and operating history on your identity sheet'),
      ],
    },
    {
      section: L1,
      title: 'The business credit bureaus',
      summary: 'D&B, Experian, Equifax, the SBFE and equipment-lending data: what each one does.',
      minutes: 9,
      lesson: [
        'Derek says a corporation has five bureaus, not three: Dun & Bradstreet, Experian, Equifax, the Small Business Financial Exchange (SBFE) and "PayNet." That is a fair map. PayNet is a commercial lending and equipment-finance data exchange now owned by Equifax.',
        'Dun & Bradstreet: start a file with a free D-U-N-S number. Its PAYDEX score runs 1–100; 80 means you pay on time, higher means early. Vendor net-30 accounts often report here. D&B may ask you for more information; answer accurately.',
        'Experian Business: reports revolving accounts like business cards and many vendor lines, plus an Intelliscore and a risk class (1 is lowest risk). Derek\'s tip to monitor your Experian business file is good. As of late 2026 Experian lists its Business Credit Advantage monitoring at $199 a year, and a one-time CreditScore report at $59.95.',
        'SBFE: a lender-only exchange where banks and card issuers share small-business payment data. Owners cannot sign up or see it directly. You see its effect through business reports from certified vendors such as Experian. In the interview, SBFE is where installment loan history shows up, which is why he calls it the most important file for "real money."',
        'Equipment and auto financing: equipment lenders share data through exchanges like PayNet. Paying equipment, vehicle and fleet loans on time builds this side of your file.',
        'One correction: signing up with Experian does not "push you through" the other bureaus. Each bureau builds its file from what lenders and vendors report to it. You build all of them by having accounts that report and paying them early.',
        'UCC filings: when a lender takes collateral, it files a UCC-1 with the state saying it has a claim, and a UCC-3 when the loan is paid or changed. Lenders search these before lending.',
      ],
      cards: [
        card('D-U-N-S number', 'Free ID from Dun & Bradstreet that starts your D&B file'),
        card('PAYDEX 80', 'You pay on time. Above 80 means early.'),
        card('Experian risk class', '1 to 5. Class 1 is the lowest risk.'),
        card('SBFE', 'Lender-only exchange of small-business loan and card data. You see it through vendor reports.'),
        card('PayNet', 'Commercial and equipment lending data exchange, owned by Equifax'),
        card('UCC-1 vs UCC-3', 'UCC-1: lender records its claim on collateral. UCC-3: amends or ends it, e.g. after payoff.'),
      ],
      quiz: [
        q('Can a business owner sign up with the SBFE directly?', ['Yes, for $189', 'No, it is lender-only; you see it through vendor reports', 'Yes, it is free', 'Only C-corps can'], 1, 'Only member lenders report and only certified vendors license the data.'),
        q('What PAYDEX means you pay on time?', ['50', '60', '80', '100 is required'], 2, 'PAYDEX 80 means on-time. Paying early pushes it higher.'),
        q('Does registering with Experian make other bureaus report your accounts?', ['Yes, it pushes you through all five', 'No, each bureau builds its file from what is reported to it', 'Only D&B', 'Only for C-corps'], 1, 'Files grow from accounts that report to each bureau.'),
        q('A UCC-1 filing means…', ['You paid off a loan', 'A lender recorded its claim on your collateral', 'Your company dissolved', 'You got a D-U-N-S number'], 1, 'UCC-1 is the lender\'s public notice of its security interest.'),
      ],
      caution: 'Business bureaus are less regulated than consumer bureaus. Check your files for errors at least quarterly and dispute mistakes with the bureau and the lender.',
      items: [
        get('A free D-U-N-S number from Dun & Bradstreet', 'Use your identity sheet so every field matches.', 'https://www.dnb.com/en-us/smb/duns/get-a-duns.html'),
        act('Look up your company on Experian Business and Equifax Business', 'A file may already exist from your state filing or bank.'),
        get('Business credit monitoring for at least Experian', 'Experian lists Business Credit Advantage at $199/year; compare with D&B and Nav before buying.', 'https://www.experian.com/small-business/comparison-chart'),
        act('Record your starting scores', 'PAYDEX, Experian Intelliscore and risk class, Equifax scores. Your consultant tracks them each quarter.'),
        learn('Know which bureau tracks which type of credit', 'D&B: vendors. Experian: cards and vendors. SBFE: bank loans and cards. PayNet: equipment.'),
      ],
    },
    {
      section: L1,
      title: 'Build tradelines the right way',
      summary: 'Five to eight reporting accounts and an 80+ PAYDEX before you ask for real money.',
      minutes: 9,
      lesson: [
        'A tradeline is an account that reports your payment history to a bureau. Derek\'s target: five to eight tradelines with a PAYDEX of 80, and an Experian risk rating of 1 to 2. Without at least one tradeline, he says, you are "pretty much not going to get any decent money" today. That matches what lenders say: a thin file is risky.',
        'Starter vendor accounts (net-30) are the usual first step: office, shipping and industrial suppliers that sell on 30-day terms and report payments. They are not "for money," as Derek says, but they build the file. Buy things you actually need, and pay early.',
        'Next come store and fleet cards, then business credit cards and lines with banks. Each layer is easier to get once the one below it is reporting on time.',
        'The interview mentions paying for tradelines: a service that reports a $10,000 account for $1,000, and Derek\'s own company placing $100,000 to $2 million tradelines on corporations. Be very careful. A real reporting account you actually use and pay is fine. Paying someone to report an account that does not exist, or that you do not really owe on, puts false data in your file, and using it to get credit can be bank fraud.',
        'He also says he will train people to become "data furnishers" who put tradelines on other people\'s companies. A data furnisher is any business that reports its real customers\' payments to a bureau. Reporting made-up accounts for a fee is not a business, it is fraud, and bureaus remove furnishers who do it.',
        'He suggests splitting a large tradeline, $25K reported to Experian and $75K to SBFE. You cannot choose where a lender reports. What you can do is choose lenders who report to the bureaus that matter for your next step, and ask before you open an account.',
      ],
      cards: [
        card('Tradeline', 'An account that reports your payment history to a bureau'),
        card('Target before applying for real money', '5–8 tradelines, PAYDEX 80+, Experian risk class 1–2'),
        card('Net-30 vendor account', 'Supplier credit you pay within 30 days, often reported to D&B or Experian'),
        card('The layer order', 'Vendor net-30 → store and fleet cards → bank cards and lines → loans'),
        card('Paid "tradeline" that reports a fake account', 'False data in your file. Using it to get credit can be bank fraud.'),
      ],
      quiz: [
        q('Which tradeline is legitimate?', ['A $100K account you never opened, reported for a fee', 'A net-30 vendor account you use and pay early', 'A friend\'s company card added to your file without a real account', 'Any account a seller promises'], 1, 'Real accounts you use and pay are the only safe tradelines.'),
        q('What is the usual order of building business credit?', ['Bank loans first', 'Vendor net-30, then store/fleet cards, then bank credit', 'Crowdfunding first', 'It does not matter'], 1, 'Each layer qualifies you for the next.'),
        q('Can you choose which bureau a lender reports to?', ['Yes, you tell them', 'No, but you can pick lenders that report where you need', 'Only for vendors', 'Only for C-corps'], 1, 'Ask a lender where it reports before opening the account.'),
        q('How do you push PAYDEX above 80?', ['Pay early', 'Pay on the due date', 'Pay late', 'Open more accounts'], 0, 'PAYDEX rewards paying before the due date.'),
      ],
      caution: 'If a seller promises six-figure tradelines on your company for a fee, ask: is this a real account I can use and must repay? If not, do not buy it.',
      items: [
        act('Open 3 starter net-30 vendor accounts that report', 'Ask each vendor which bureaus it reports to. Buy only what the business needs.'),
        act('Pay every vendor invoice early', 'Set reminders 10 days before each due date.'),
        act('Add 2–3 store or fleet cards once vendors are reporting'),
        act('Reach 5–8 reporting tradelines', 'Confirm each one appears on your business reports.'),
        act('Hit PAYDEX 80+ and Experian risk class 1–2 before Level 1 applications', 'Your consultant checks this with you.'),
        learn('Know how to spot a fake or "rented" tradeline offer'),
      ],
    },
    {
      section: L1,
      title: 'The bank relationship',
      summary: 'Open accounts, season real deposits, and apply in a smart order.',
      minutes: 8,
      lesson: [
        'Walk into the bank with your ID and the core documents: articles of incorporation, EIN letter and a recent good-standing certificate. Derek\'s advice: also put real money in and let it sit (he says about two weeks) before you ask to borrow, so you are a customer, not a stranger.',
        'Most lenders look at several months of statements, so think in months, not weeks. Steady deposits from real customers and healthy average balances are what they want to see.',
        'Derek prefers applying online over in a branch, because a relationship manager looks closely at everything. That is his opinion. Online applications are faster; a banker who knows you can be a big help for larger or unusual requests. Try both.',
        'Do not credit-stack. Applying for many cards at once can stack hard inquiries, and banks share data. Banks also watch new accounts closely until the first payments are made. Space your applications and make your first payments on time.',
        'Derek suggests asking for a credit limit increase within minutes of an approval. Some issuers allow it; others do a hard pull or decline new accounts. A safer habit is to ask after three to six months of on-time payments. Lenders do size new offers partly on what other lenders gave you, so each good account helps the next.',
        'He mentions "stated income" and "no-doc" products. Stated income means you tell the lender your revenue instead of uploading proof. It must still be true. Lenders can verify later, often with IRS transcripts.',
      ],
      cards: [
        card('Documents to open a business account', 'ID, articles, EIN letter, good-standing certificate (often bylaws or a resolution too)'),
        card('Credit stacking', 'Applying for many accounts at once. Can stack inquiries and red-flag you.'),
        card('Stated income', 'You state your revenue instead of proving it. It must still be true.'),
        card('When to ask for a limit increase', 'Safest after 3–6 months of on-time payments'),
      ],
      quiz: [
        q('What should you do before borrowing from a new bank?', ['Apply the same day', 'Open an account and season real deposits', 'Close other accounts', 'Use a personal account'], 1, 'Being an existing customer with healthy deposits helps.'),
        q('With a stated-income application, your revenue number…', ['Can be anything', 'Must be true and can be verified', 'Is never checked', 'Should be doubled'], 1, 'Lenders can verify with tax transcripts. A false number is a false statement.'),
        q('Why avoid credit stacking?', ['It is always illegal', 'Many applications at once can stack inquiries and raise red flags', 'Banks never share data', 'It lowers taxes'], 1, 'Space applications and build a payment history between them.'),
      ],
      caution: 'Every number on an application, including stated income, must be true. Lying to a federally insured bank is a federal crime.',
      items: [
        get('Your bank-ready folder', 'ID, articles, bylaws/resolution, EIN letter, good-standing certificate (≤6 months), lease, business identity sheet.'),
        act('Open a business checking account at the bank you want to borrow from'),
        act('Deposit real business revenue and keep a healthy balance', 'Let at least 2 weeks pass before asking to borrow; 3–6 months of statements is stronger.'),
        act('Plan the order of your first applications with your consultant', 'Space them out. No credit stacking.'),
        act('Make the first payment on every new account on time'),
      ],
    },
    {
      section: L1,
      title: 'Level 1 funding: cards, lines and loans',
      summary: 'Revolving credit vs installment loans, personal guarantees, and using the money well.',
      minutes: 9,
      lesson: [
        'Derek\'s Level 1 target is roughly $100K–$500K in business credit cards and lines, leveraged up to about $1–1.5M in loans for a strong file. Treat those as what is possible over time for a well-built company, not a promise.',
        'Revolving credit (cards and lines) lets you borrow, repay and borrow again. Installment loans give you a lump sum you repay on a set rate and term. Derek calls an installment line "the best you can get from a bank," and banks report those to the SBFE.',
        'The biggest question people ask is "how do I avoid a personal guarantee (PG)?" Most small-business credit requires one until the company has strong revenue and history. Expect to sign one early, and only borrow what you can repay if the business struggles.',
        'Derek describes taking cash off five $25K cards to buy a $125K car outright, so you "own the car" even if you fall behind. Card cash advances usually carry high fees and interest, and many card agreements limit how the money can be used. You still owe the card debt, and missing payments can lead to collections and lawsuits. Run the numbers with your consultant before using card money for large purchases.',
        'He also warns against showing off a stack of credit cards instead of building the business. Every borrowed dollar should go into something that earns or saves more than it costs.',
      ],
      cards: [
        card('Revolving credit', 'Borrow, repay and borrow again: cards and lines of credit'),
        card('Installment loan', 'A lump sum repaid on a set rate and term'),
        card('Personal guarantee', 'You promise to repay personally if the business cannot'),
        card('Cash advance', 'Cash taken from a credit card, usually with high fees and immediate interest'),
        card('Use-of-funds test', 'Will this earn or save more than the borrowing costs?'),
      ],
      quiz: [
        q('Which is an installment loan?', ['A business credit card', '$100K repaid monthly over 5 years at a set rate', 'A net-30 vendor account', 'A line you can redraw'], 1, 'Set amount, rate and term: that is installment.'),
        q('Early-stage business credit usually…', ['Never needs a personal guarantee', 'Requires a personal guarantee', 'Is free', 'Is only for C-corps'], 1, 'Expect a PG until the business has strong revenue and history.'),
        q('Using card cash advances to buy a car outright…', ['Erases the debt', 'Still leaves you owing the cards, often at high cost', 'Is always cheaper than a car loan', 'Raises your PAYDEX'], 1, 'The debt moves to the cards; it does not go away.'),
      ],
      caution: 'Do not apply for credit you cannot afford to repay personally. A plan that depends on "the corporation can wiggle out" of a guaranteed debt will follow you personally.',
      items: [
        get('A one-page use-of-funds plan', 'What the money buys, what it earns, and how and when it is repaid.'),
        act('Apply for your first business credit cards and lines in your planned order'),
        act('Set autopay for at least the minimum on every account'),
        act('Track every account: limit, balance, rate, due date, PG yes/no', 'Your consultant can set this up as a step in your portal.'),
        learn('Know what you are personally guaranteeing before you sign'),
      ],
    },
    {
      section: L1,
      title: 'Leverage with assets and company value',
      summary: 'Build value in the company, not just in your pocket, and keep the balance sheet honest.',
      minutes: 9,
      lesson: [
        'Derek\'s point: wealthy people are wealthy mainly because of what their companies are worth, not cash in a closet. Lenders value a company with real assets and earnings more than an owner with cash, because a company can be sold.',
        'Using business credit to buy real, useful assets (equipment, vehicles, property) and holding them in the company is a normal way to grow. The asset goes on the balance sheet, and so does the debt used to buy it.',
        'He says a company is worth "three, six or nine times" what it holds. There is no such rule. Companies are valued on earnings, cash flow, assets and growth, and multiples vary hugely by industry and size. A CPA or valuation professional can tell you what yours is worth.',
        'The debt-buying idea: banks sell defaulted ("non-performing") credit-card debt for pennies on the dollar. Derek suggests buying $1M of it for about $300 and putting $1M on your balance sheet to impress a bank. This does not work honestly. Accounting rules record purchased debt at what you paid or what you can realistically collect, not its face value. Showing a lender $1M of value you paid $300 for is a misleading financial statement.',
        'Buying and collecting debt is a real business, but it needs a collection agency or debt-buyer license in many states and must follow the Fair Debt Collection Practices Act. It is not a balance-sheet shortcut.',
        'He also says that if a company goes down, you can move its assets into a new company with no debt and come out "bigger than before you failed." Moving assets out to avoid paying creditors is a fraudulent transfer. Courts can undo it and hold owners personally liable, and in bankruptcy it can be a crime. Real asset protection is set up in advance, with an attorney, before any debt is in trouble.',
      ],
      cards: [
        card('Where purchased debt goes on the balance sheet', 'At what you paid or can realistically collect, not its face value'),
        card('Non-performing debt', 'Loans or cards the borrower stopped paying, sold cheaply by lenders'),
        card('Fraudulent transfer', 'Moving assets to avoid creditors. Courts can reverse it and hold owners liable.'),
        card('Is there a "3, 6 or 9 times" valuation rule?', 'No. Value depends on earnings, cash flow, assets, growth and industry.'),
        card('Real asset protection', 'Planned in advance with an attorney, before any debt is in trouble'),
      ],
      quiz: [
        q('You paid $300 for $1M face value of defaulted debt. What goes on your balance sheet?', ['$1,000,000', 'About what you paid or can realistically collect', 'Nothing ever', '$3,000,000'], 1, 'Assets are recorded at cost or realistic value. Face value would mislead a lender.'),
        q('Moving a failing company\'s assets into a new company to avoid its creditors is…', ['Smart restructuring', 'A fraudulent transfer that courts can reverse', 'Required by law', 'Tax-free'], 1, 'Creditors can claw back the assets and pursue the owners.'),
        q('What actually drives a company\'s value?', ['A fixed multiple of 3, 6 or 9', 'Earnings, cash flow, assets, growth and industry', 'The number of shares', 'The corporate kit'], 1, 'Valuation is based on what the business earns and owns.'),
        q('What do you need to run a debt-buying business in many states?', ['Nothing', 'A license, and compliance with the FDCPA', 'Only a C-corp', 'A corporate seal'], 1, 'Debt buying and collection are licensed and regulated.'),
      ],
      caution: 'Never put an asset on a financial statement at a value you cannot support, and never move assets to dodge creditors. Both can lead to personal liability and criminal charges.',
      items: [
        act('List the real assets the business owns and what you paid', 'Equipment, vehicles, inventory, property. Your CPA uses this for your balance sheet.'),
        act('Have your CPA prepare a balance sheet and profit & loss statement'),
        act('Title business assets in the company\'s name', 'Vehicles, equipment and property used by the business.'),
        act('Meet an attorney about asset protection before taking on large debt'),
        learn('Know why booking debt at face value and moving assets away from creditors are off-limits'),
      ],
    },
    {
      section: L1,
      title: 'Bigger loans: documents, cash flow and taxes',
      summary: 'Full-doc lending, bank statements, CPA financials, SBA basics.',
      minutes: 9,
      lesson: [
        'After cards and stated-income products, larger loans need documents: tax returns, bank statements, financial statements and a plan. Derek says you can use CPA-prepared (unaudited) financial statements instead of audited ones for many loans, which is often true for smaller loans.',
        'Here he describes moving the same $100K among five bank accounts every month, and running it through a second "marketing company," so each account shows big deposits and balances and you can borrow "75% of $500,000." Do not do this. Underwriters remove transfers between your own accounts and related companies, and inflating deposits or balances to qualify is loan fraud. It is also the kind of pattern banks report to regulators.',
        'What does work: real revenue deposited consistently, healthy average balances, clean books, and tax returns that match the statements. Having accounts at several banks is fine; making money look bigger than it is, is not.',
        'His tax point is good: report and pay tax on real income. Lenders often confirm income with IRS transcripts (Form 4506-C), so a strong year on paper that is missing from your return will not help.',
        'Derek calls SBA loans "baby" money that ignores startups. SBA-backed 7(a) loans go up to $5 million, and there are microloans for very small businesses. It is true that SBA lenders usually want experience, some cash injection and often two years of returns. For many established small businesses they are among the best rates and terms available.',
        'He says to "go show projected" income with a CPA. Projections are useful for planning and investors. Label them as projections; never present them as actual results.',
      ],
      cards: [
        card('Full-doc loan', 'A loan underwritten with tax returns, bank statements and financial statements'),
        card('What underwriters do with transfers between your accounts', 'Remove them. Only real outside revenue counts.'),
        card('Form 4506-C', 'Lets a lender get your tax transcripts from the IRS'),
        card('SBA 7(a) maximum', '$5 million'),
        card('Projections', 'Forecasts for planning. Always labeled as projections, never as actual results.'),
      ],
      quiz: [
        q('Moving the same money among your own accounts to show bigger deposits…', ['Is smart leveraging', 'Is removed by underwriters and can be loan fraud', 'Is required by banks', 'Doubles your loan'], 1, 'Lenders exclude internal transfers. Using them to inflate income misleads the lender.'),
        q('How do lenders often confirm the income on your application?', ['They trust you', 'IRS transcripts through Form 4506-C', 'Instagram', 'Your corporate kit'], 1, 'Tax transcripts are a standard income check.'),
        q('What is the SBA 7(a) loan maximum?', ['$50K', '$500K', '$5 million', 'No SBA loans exist'], 2, 'SBA 7(a) loans go up to $5 million.'),
        q('Financial projections should be…', ['Shown as actual results', 'Clearly labeled as projections', 'Left out of all plans', 'Signed by the bank'], 1, 'Projections help planning. Presenting them as actuals is misleading.'),
      ],
      caution: 'Never move money around to make deposits, balances or revenue look bigger than they are. Banks watch for exactly this, and it is treated as fraud.',
      items: [
        get('Two years of business tax returns, filed and paid', 'Plus personal returns. If you are new, start now and file on time every year.'),
        get('CPA-prepared financial statements', 'Profit & loss, balance sheet, and projections clearly labeled as projections.'),
        get('The last 6 months of business bank statements', 'Real revenue, consistent deposits, no internal transfers counted as income.'),
        get('A written business plan and use-of-funds summary'),
        act('Review SBA loan options with your consultant', 'Experience, cash injection and time in business requirements.', 'https://www.sba.gov/funding-programs/loans'),
        act('Make sure your tax returns, statements and applications all match'),
      ],
    },

    // ---------------- Level 2 ----------------
    {
      section: L2,
      title: 'Stock and equity basics',
      summary: 'What stock really is, and what you give up when you sell it.',
      minutes: 8,
      lesson: [
        'Derek compares stock to livestock: in many places, wealth is how many animals you own and can trade. Shares are similar in that they are a store of value you can trade, but only if the business behind them is worth something.',
        'Authorized shares are the maximum the articles allow. Issued shares are the ones actually given to owners. You can authorize millions of shares at little cost, which is what he means by "unlimited stock."',
        'He says that when you give out stock, unlike giving equity, "you\'re not giving away a piece of your business." That is incorrect. Stock is equity. Each share is a piece of ownership. Selling 20% of your shares means investors own 20% of the company and of its future profits and sale price.',
        'Dilution: when you issue new shares, existing owners own a smaller percentage. That is fine when the new money makes the company more valuable, and painful when it does not.',
        'Common vs preferred stock: preferred usually gets paid first in a sale and may have special rights. Investors often ask for it. Convertible notes and SAFEs are ways to take money now that turn into shares later.',
        'A cap table is the list of who owns what. Keep it accurate from day one; investors and buyers will review it.',
      ],
      cards: [
        card('Authorized vs issued shares', 'Authorized: the maximum allowed. Issued: actually given to owners.'),
        card('Is stock the same as equity?', 'Yes. Every share is a piece of ownership.'),
        card('Dilution', 'Issuing new shares shrinks existing owners\' percentage'),
        card('Preferred stock', 'Usually paid before common stock in a sale, with special rights'),
        card('Cap table', 'The record of who owns which shares'),
        card('SAFE', 'Simple Agreement for Future Equity: money now, shares later'),
      ],
      quiz: [
        q('You sell 25% of your company\'s shares to investors. They now own…', ['Nothing, stock is not equity', '25% of the company', 'Only the paper', 'All of it'], 1, 'Stock is ownership. 25% of shares is 25% of the company.'),
        q('What does dilution mean?', ['Your shares are worth more', 'Your ownership percentage shrinks when new shares are issued', 'You pay more tax', 'You lose your corporation'], 1, 'New shares split the same company into more pieces.'),
        q('Why keep an accurate cap table from day one?', ['It is decoration', 'Investors and buyers will review who owns what', 'It replaces taxes', 'Banks require a seal'], 1, 'Messy ownership records slow or kill deals.'),
      ],
      caution: 'Never promise anyone stock, profits or a return before talking to a securities attorney. Even a casual promise can count as offering a security.',
      items: [
        learn('Know the difference between authorized and issued shares'),
        learn('Understand that selling stock means selling ownership'),
        get('A cap table (spreadsheet or cap table software)', 'Every shareholder, number of shares, class and date issued.'),
        act('Review your articles: how many shares are authorized, and of what classes'),
      ],
    },
    {
      section: L2,
      title: 'Crowdfunding under the JOBS Act (Reg CF)',
      summary: 'Raise up to $5M a year from the public through a registered portal.',
      minutes: 10,
      lesson: [
        'Derek correctly credits the JOBS Act ("Jumpstart Our Business Startups"), signed by President Obama in 2012. Its crowdfunding rules (Regulation Crowdfunding, or Reg CF) let a company sell securities to ordinary people, not just the wealthy.',
        'Limits: a company can raise up to $5 million in a 12-month period under Reg CF. The interview\'s "$1.2 million, then $5 million after taxes" mixes up the financial-statement tiers.',
        'Financial statements (2022 SEC thresholds): up to $124,000, certified by the CEO; over $124,000 up to $618,000, reviewed by an independent CPA; above that, audited. A company\'s first Reg CF offering can raise up to $1.235 million with reviewed statements. Ask your CPA to confirm current numbers before you file.',
        'He says you "don\'t need a broker-dealer." You do not need a traditional underwriter, but Reg CF offerings must run through a single SEC-registered, FINRA-member funding portal or broker-dealer. You cannot just post your offering on social media and take money.',
        'You file a Form C with the SEC before the campaign, and an annual report afterward while you have Reg CF investors. Ordinary investors are limited in how much they can put in each year, which protects them.',
        'Bigger raises can use Regulation A+ ("mini-IPO") with higher limits, more disclosure and SEC review. Your securities attorney will tell you which route fits.',
      ],
      cards: [
        card('JOBS Act', 'Jumpstart Our Business Startups Act, signed in 2012'),
        card('Reg CF maximum', '$5 million in 12 months'),
        card('Reg CF must go through…', 'One SEC-registered funding portal or broker-dealer'),
        card('Form C', 'The SEC filing for a Reg CF offering'),
        card('First-time Reg CF with reviewed financials', 'Up to $1.235 million'),
        card('Reg A+', 'A "mini-IPO" with higher limits and more SEC review'),
      ],
      quiz: [
        q('How much can a company raise under Reg CF in 12 months?', ['$1.2 million', '$5 million', '$50 million', 'Unlimited'], 1, 'The Reg CF cap is $5 million in a 12-month period.'),
        q('Where must a Reg CF offering take place?', ['Your Instagram', 'An SEC-registered funding portal or broker-dealer', 'Your bank', 'Anywhere'], 1, 'Reg CF requires a single registered intermediary.'),
        q('A first-time Reg CF raise up to $1.235M can use…', ['No financials', 'CPA-reviewed financial statements', 'Projections only', 'A pitch deck only'], 1, 'First-time issuers get relief from audits up to $1.235M.'),
        q('What do you file with the SEC before a Reg CF campaign?', ['Form D', 'Form C', 'Form 1040', 'A UCC-1'], 1, 'Form C is the Reg CF offering statement.'),
      ],
      caution: 'Securities rules are strict and penalties are personal. Do not take investor money, promise returns or advertise an offering before your securities attorney approves the plan.',
      items: [
        act('Hire a securities attorney', 'Choose Reg CF vs Reg A+ vs Reg D for your raise.'),
        get('Financial statements at the right level for your raise', 'CEO-certified, CPA-reviewed or audited, depending on the amount.', 'https://www.sec.gov/files/inflation-adjustments-infographic.pdf'),
        act('Choose a registered funding portal', 'Check it on FINRA\'s list of funding portals.', 'https://www.finra.org/about/entities-we-regulate/funding-portals-we-regulate'),
        get('A pitch deck and campaign page, reviewed by your attorney'),
        act('File Form C (your portal and attorney handle this)'),
        act('Calendar your annual report and investor updates after the raise'),
      ],
    },

    // ---------------- Level 3 ----------------
    {
      section: L3,
      title: 'Private placements and the Boiler Room lesson',
      summary: 'PPMs, accredited investors, transfer agents, and why advertising to followers is regulated.',
      minutes: 11,
      lesson: [
        'Derek tells everyone to watch the 2000 film Boiler Room with a notepad, and calls it where "the big money is raised." Watch it, but notice what it actually shows: an unlicensed-style brokerage pressuring people into worthless stock in a pump-and-dump scheme that ends in an FBI raid. The lesson is how investor money gets raised and why the rules exist, not a script to copy.',
        'A private placement sells shares to selected investors without a public registration, usually under Regulation D. Rule 506(b): unlimited money, mostly accredited investors, and no general advertising. Rule 506(c): you may advertise publicly, but every investor must be accredited and you must verify it. File Form D with the SEC and follow state rules.',
        'An accredited investor is, roughly, someone with over $200,000 income ($300,000 with a spouse) or $1 million net worth not counting their home, or certain licensed professionals and entities.',
        'A private placement memorandum (PPM) explains the business, the terms and all the risks, including that investors can lose everything. A pitch deck is the short version investors look at first. Both should be prepared or reviewed by your securities attorney.',
        'Derek suggests telling millions of social-media followers "I\'m building a skyscraper, want to invest?" Advertising an offering to the general public is only allowed under specific rules: 506(c) (accredited only, verified), Reg CF (through a portal) or Reg A+. Posting it to everyone under a 506(b) deal breaks the exemption.',
        'A transfer agent keeps the official record of who owns your shares and handles transfers between holders. It does not "exchange your paper for their green paper." People who sell your shares for a commission generally must be registered brokers; paying unregistered "finders" can void the deal.',
        'Raising money as a "boutique" with an SEC attorney, as Derek describes, is real. The SEC attorney is not optional.',
      ],
      cards: [
        card('Rule 506(b)', 'Private placement, mostly accredited investors, no general advertising'),
        card('Rule 506(c)', 'May advertise publicly, but every investor must be accredited and verified'),
        card('Accredited investor (individual)', '$200K+ income ($300K joint) or $1M+ net worth not counting the home'),
        card('PPM', 'Private placement memorandum: business, terms and all the risks'),
        card('Transfer agent', 'Keeps the official shareholder record and processes transfers'),
        card('Form D', 'Notice filed with the SEC for a Reg D offering'),
        card('What Boiler Room actually shows', 'A pump-and-dump fraud. Study why the rules exist, not the tactics.'),
      ],
      quiz: [
        q('You want to post your offering to all your followers. Which route allows public advertising?', ['506(b)', '506(c) with verified accredited investors only', 'Any private placement', 'No paperwork needed'], 1, '506(c) allows advertising; 506(b) does not. Reg CF and Reg A+ are the public options.'),
        q('What does a transfer agent do?', ['Gives you cash for your shares', 'Keeps the shareholder record and processes transfers', 'Approves loans', 'Writes your PPM'], 1, 'It is the official recordkeeper for share ownership.'),
        q('What does the movie Boiler Room depict?', ['A model compliant brokerage', 'A pump-and-dump fraud', 'An SBA loan', 'A crowdfunding portal'], 1, 'Learn from it as a warning, not a playbook.'),
        q('Which person usually needs to be a registered broker?', ['Anyone selling your shares for a commission', 'Your CPA', 'Your registered agent', 'Nobody'], 0, 'Paying unregistered people commissions to sell securities causes serious problems.'),
      ],
      caution: 'Investor money is the most regulated money there is. Violations can mean returning every dollar, SEC enforcement and personal liability.',
      items: [
        act('Watch Boiler Room and list three practices it shows that are illegal', 'Then list how a compliant raise does it instead.'),
        act('Hire a securities attorney before talking to any investor'),
        act('Decide with your attorney: 506(b), 506(c), Reg CF or Reg A+'),
        get('A pitch deck', 'Problem, solution, market, traction, team, terms, use of funds.'),
        get('A private placement memorandum prepared by your attorney'),
        get('A transfer agent (or cap table platform) for shareholder records'),
        act('File Form D and any state notices (your attorney handles this)', undefined, 'https://www.sec.gov/resources-small-businesses/smallbiz-essentials-what-pathways-are-available-raise-capital-investors'),
      ],
    },
    {
      section: L3,
      title: 'Funds, "being the bank," and going public',
      summary: 'Managing other people\'s money, lending licenses, public markets and selling the company.',
      minutes: 9,
      lesson: [
        'Derek\'s Level 3 is "managing money," pointing to Robert F. Smith, whose firm Vista Equity Partners manages tens of billions in private equity. Running a fund is a real path, but it is one of the most regulated businesses in America.',
        'A fund that pools investors\' money must follow securities law and the Investment Company Act, and the people managing it usually must register as investment advisers with the SEC or their state. This is a later-career goal with a team of attorneys and compliance staff.',
        '"Becoming the bank," lending your borrowed money to others, also needs licensing: most states require a lending license for business or consumer loans, and usury limits cap interest rates. Lending money you borrowed also stacks your risk if borrowers do not pay.',
        'Going public: "Scratch to PubCo" ends with a publicly traded company. Routes include a traditional IPO, a Reg A+ offering, a direct listing or a merger with an existing public company. Each brings audited financials, ongoing SEC reporting and big legal costs. Most small companies never need to.',
        'The more common finish line is mergers and acquisitions: selling all or part of the company. Everything in Level 1 (clean books, real assets, real revenue, tax history) is what raises your sale price.',
        'Derek\'s closing message, that all of this "starts with that corp," is the honest takeaway: a properly built, properly run company is the base for every level.',
      ],
      cards: [
        card('Investment adviser', 'Someone managing others\' money for a fee. Usually must register with the SEC or state.'),
        card('Lending to others as a business', 'Usually needs a state lending license and must follow usury limits'),
        card('Ways to go public', 'IPO, Reg A+, direct listing, or merging with an existing public company'),
        card('M&A', 'Mergers and acquisitions: selling or combining companies'),
        card('What raises your sale price', 'Clean books, real assets, real revenue and tax history'),
      ],
      quiz: [
        q('To manage a fund of other people\'s money you usually need…', ['Nothing but a C-corp', 'Securities compliance and investment adviser registration', 'Only a pitch deck', 'A corporate kit'], 1, 'Pooled investment funds are tightly regulated.'),
        q('Lending money to other businesses as a business usually requires…', ['A state lending license and following usury limits', 'Only an EIN', 'Nothing', 'An S election'], 0, 'Lending is a licensed activity in most states.'),
        q('For most small companies, the most likely "exit" is…', ['An IPO next year', 'Selling the company (M&A)', 'Dissolving it', 'Never selling'], 1, 'Sales and mergers are far more common than IPOs.'),
      ],
      caution: 'Do not pool investor money, run a fund or lend to others without licensed legal counsel. These are some of the most heavily enforced areas of finance.',
      items: [
        learn('Know the registrations a fund or lending business needs'),
        act('Write your long-term goal: keep, sell, raise a fund, or go public'),
        act('Book a planning session with a CPA and attorney about your exit path'),
        act('Schedule quarterly check-ins with your consultant to keep every level on track'),
      ],
    },
    {
      section: 'Finish strong',
      title: 'Stay compliant and keep building',
      summary: 'The habits that keep the company fundable year after year.',
      minutes: 5,
      lesson: [
        'Keep the corporation in good standing: file annual reports, pay state fees, keep your registered agent current, and hold and record board and shareholder meetings.',
        'File and pay taxes on time every year. Your returns are your income history.',
        'Keep personal and business money separate, always. Pay every account early. Check your business and personal credit files at least every quarter and dispute errors.',
        'Before each new round of funding, refresh your bank-ready folder: new good-standing certificate, latest statements, latest returns, updated financials and an updated use-of-funds plan.',
        'Teach what you learn. Derek\'s point that a stronger household builds a stronger community is the best reason to do this the right way.',
      ],
      cards: [
        card('Yearly corporate must-dos', 'Annual report and fee, registered agent current, minutes recorded, taxes filed'),
        card('Quarterly money habits', 'Check business and personal credit, review statements, pay early'),
        card('Before every new funding round', 'Refresh good standing, statements, returns, financials and use-of-funds plan'),
      ],
      quiz: [
        q('Which keeps your company fundable?', ['Skipping annual reports', 'Filing taxes and annual reports on time and keeping money separate', 'Mixing personal and business accounts', 'Changing names often'], 1, 'Consistency and compliance are what lenders reward.'),
        q('How often should you review your business credit files?', ['Never', 'At least quarterly', 'Once every 7 years', 'Only after a denial'], 1, 'Quarterly reviews catch errors before they cost you.'),
      ],
      caution: null,
      items: [
        act('Set yearly reminders: annual report, state fee, tax deadlines, registered agent renewal'),
        act('Record board and shareholder minutes at least once a year'),
        act('Set quarterly reminders to check business and personal credit'),
        act('Refresh your bank-ready folder before each new funding round'),
        act('Celebrate and book your next-level planning call'),
      ],
    },
  ],
}

export const STARTER_CURRICULA: SeedCurriculum[] = [FUNDING_PATH]

/** Seed content shaped like database rows, for demo mode. */
export function seedAsCurriculum(seed: SeedCurriculum, id = `demo-${seed.slug}`): Curriculum {
  const now = new Date(0).toISOString()
  return {
    ...seed,
    id,
    created_at: now,
    updated_at: now,
    steps: seed.steps.map((s, i) => {
      const stepId = `${id}-s${i + 1}`
      return {
        ...s,
        id: stepId,
        curriculum_id: id,
        position: i,
        items: s.items.map((it, j) => ({ id: `${stepId}-i${j + 1}`, step_id: stepId, position: j, kind: it.kind, label: it.label, detail: it.detail ?? null, link_url: it.link_url ?? null })),
      }
    }),
  }
}
