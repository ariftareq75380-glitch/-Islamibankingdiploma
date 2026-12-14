import React, { useState } from 'react';
import { 
  Send, 
  CheckCircle2, 
  AlertCircle,
  PenLine
} from 'lucide-react';
import { SiteSettings } from '../types';
import { supabase } from '../utils/supabase';
import { toBengaliNumerals } from '../utils/dateUtils';

// Words in a text (Bengali/English — split on whitespace).
const countWords = (text: string): number =>
  text.trim().split(/\s+/).filter(Boolean).length;

interface InformationalPagesProps {
  page: 'about' | 'contact' | 'submit-article' | 'privacy' | 'disclaimer';
  settings: SiteSettings;
  lang: 'bn' | 'en';
}

export const InformationalPages: React.FC<InformationalPagesProps> = ({
  page,
  settings,
  lang
}) => {
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formSubject, setFormSubject] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formSending, setFormSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formEmail || !formMessage) return;
    setFormError(null);
    setFormSending(true);
    // Messages are stored in the `contact_messages` table (see
    // supabase/migrations/20261118_contact_messages.sql — it must be run
    // once in the Supabase SQL Editor). A failure is shown honestly;
    // success is only shown after the row is actually saved.
    const { error } = await supabase.from('contact_messages').insert({
      name: formName.trim(),
      email: formEmail.trim(),
      subject: formSubject.trim() || null,
      message: formMessage.trim()
    });
    setFormSending(false);
    if (error) {
      setFormError(
        lang === 'bn'
          ? 'দুঃখিত, বার্তা পাঠানো যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'Sorry, your message could not be sent. Please try again in a while.'
      );
      return;
    }
    setFormSubmitted(true);
    setFormName('');
    setFormEmail('');
    setFormSubject('');
    setFormMessage('');
  };

  // "লেখা পাঠান" (Write for Us) form state — guest article submissions.
  const [subName, setSubName] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [subTitle, setSubTitle] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [subContent, setSubContent] = useState('');
  const [subWhatsapp, setSubWhatsapp] = useState('');
  const [subProfession, setSubProfession] = useState('');
  // Rule 7: references are mandatory (rule 8: minimum 300 words).
  const [subReferences, setSubReferences] = useState('');
  const [subSubmitted, setSubSubmitted] = useState(false);
  const [subSending, setSubSending] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const subWordCount = countWords(subContent);

  const handleSubmitArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName || !subEmail || !subTitle || !subContent || !subReferences) return;
    // Rule 8: block below 300 words with a plain Bengali message.
    if (subWordCount < 300) {
      setSubError(
        lang === 'bn'
          ? `লেখাটি কমপক্ষে ৩০০ শব্দের হতে হবে — এখন ${toBengaliNumerals(subWordCount)} শব্দ হয়েছে।`
          : `Your article must be at least 300 words — currently ${subWordCount} words.`
      );
      return;
    }
    setSubError(null);
    setSubSending(true);
    // Submissions are stored in the `article_submissions` table (see
    // supabase/migrations/20261119_article_submissions.sql — it must be run
    // once in the Supabase SQL Editor, same as contact_messages).
    // A failure is shown honestly; success is only shown after the row
    // is actually saved. Nothing is published automatically — the admin
    // reviews every submission before it appears on the site.
    // The table has no `references` column, so the references are appended
    // to the body under a "তথ্যসূত্র:" heading — the admin sees them with
    // the article instead of a separate field that would break the insert.
    const { error } = await supabase.from('article_submissions').insert({
      name: subName.trim(),
      email: subEmail.trim(),
      title: subTitle.trim(),
      category: subCategory || null,
      whatsapp: subWhatsapp.trim() || null,
      profession: subProfession.trim() || null,
      content: `${subContent.trim()}\n\nতথ্যসূত্র:\n${subReferences.trim()}`,
      status: 'pending'
    });
    setSubSending(false);
    if (error) {
      setSubError(
        lang === 'bn'
          ? 'দুঃখিত, লেখা জমা দেওয়া যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।'
          : 'Sorry, your submission could not be sent. Please try again in a while.'
      );
      return;
    }
    setSubSubmitted(true);
    setSubName('');
    setSubEmail('');
    setSubTitle('');
    setSubCategory('');
    setSubWhatsapp('');
    setSubProfession('');
    setSubReferences('');
    setSubContent('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      {/* About Us Page */}
      {page === 'about' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-xs space-y-6">
          <div className="bg-[#123B32] rounded-2xl px-6 py-7 flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left border-b-4 border-[#C8A96B]">
            <div className="w-20 h-20 rounded-2xl bg-[#F7F8F5] flex items-center justify-center shrink-0">
              <img src="/logo.svg" alt="Islamic Banking Diploma" className="w-14 h-14" />
            </div>
            <div>
              <span className="text-xs font-semibold text-[#C8A96B] uppercase tracking-wider">
                {lang === 'bn' ? 'আমাদের পরিচয় ও লক্ষ্য' : 'Institutional Mission'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
                {lang === 'bn' ? 'আমাদের সম্পর্কে' : 'About Islamic Knowledge & Banking Library'}
              </h1>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#C8A96B] mt-2">
                Islamic Banking Diploma • Learn • Research • Excel
              </p>
            </div>
          </div>

          <div className="prose text-stone-700 text-sm sm:text-base leading-relaxed space-y-4 font-bengali">
            <p>
              {lang === 'bn'
                ? 'ইসলামিক জ্ঞান ও ব্যাংকিং পাঠাগার (Islamic Knowledge & Banking Library) বাংলাদেশের ব্যাংকিং সেক্টরের কর্মকর্তা, ডিপ্লোমা ইন ইসলামিক ব্যাংকিং (DIB) পরীক্ষার্থী এবং ইসলামী অর্থনীতির গবেষকদের জন্য একটি অলাভজনক ও উন্মুক্ত জ্ঞানভাণ্ডার। পাশাপাশি এখানে NTRCA শিক্ষক নিয়োগ পরীক্ষার প্রশ্নের সমাধান গাইড ও বিষয়ভিত্তিক মেধা সিরিজের বইও রয়েছে।'
                : 'Islamic Knowledge & Banking Library is an independent, non-profit academic repository established to empower banking professionals, candidates of the Diploma in Islamic Banking (DIB) conducted by the Institute of Bankers, Bangladesh (IBB), and researchers in Islamic economics. It also hosts NTRCA teacher-registration solution guides and the topic-wise Medha series books.'}
            </p>

            <h3 className="text-lg font-bold text-stone-900">
              {lang === 'bn' ? 'আমাদের মূল উদ্দেশ্যসমূহ:' : 'Our Core Educational Pillars:'}
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-stone-700">
              <li>
                <strong>{lang === 'bn' ? 'ডিআইবি পরীক্ষার প্রশ্নোত্তর সংরক্ষণ:' : 'DIB Archive Preservation:'}</strong>{' '}
                {lang === 'bn' 
                  ? 'বিগত বছরের প্রশ্নপত্র এবং অভিজ্ঞ ইসলামী ব্যাংকিং ট্রেইনারদের দ্বারা প্রস্তুতকৃত প্রামাণ্য মডেল উত্তর সবার জন্য উন্মুক্ত রাখা।'
                  : 'Systematic compilation of past examination question papers and verified model answers for Part 1 & Part 2.'}
              </li>
              <li>
                <strong>{lang === 'bn' ? 'দ্বিভাষিক গবেষণা ও কলাম:' : 'Bilingual Knowledge Dissemination:'}</strong>{' '}
                {lang === 'bn'
                  ? 'আন্তর্জাতিক অ্যাকাউন্টিং স্ট্যান্ডার্ড (AAOIFI) এবং বাংলাদেশ ব্যাংকের নীতিমালা বাংলায় সহজবোধ্য করে উপস্থাপন।'
                  : 'Bridging international standards (AAOIFI, IFSB) with local Bangladesh banking jurisprudence in accessible Bengali & English.'}
              </li>
              <li>
                <strong>{lang === 'bn' ? 'নৈতিক ও হালাল আর্থিক ব্যবস্থার প্রসার:' : 'Ethical Islamic Finance Propagation:'}</strong>{' '}
                {lang === 'bn'
                  ? 'সুদবিহীন কল্যাণমূলক অর্থায়ন এবং সম্পদভিত্তিক বিনিয়োগ পদ্ধতির তাত্ত্বিক ও বাস্তব বিশ্লেষণ।'
                  : 'Advocating for asset-backed, profit-and-loss sharing financial models free from exploitation and Riba.'}
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Contact Us Page */}
      {page === 'contact' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-xs space-y-6">
          <div className="border-b border-stone-200 pb-4">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
              {lang === 'bn' ? 'সহযোগিতা ও মতামত' : 'Get in Touch'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
              {lang === 'bn' ? 'যোগাযোগ ও ফিডব্যাক' : 'Contact Us & Student Inquiries'}
            </h1>
          </div>

          {formSubmitted ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
              <h3 className="font-bold text-emerald-950 text-base">
                {lang === 'bn' ? 'আপনার বার্তাটি সফলভাবে পাঠানো হয়েছে!' : 'Message Sent Successfully!'}
              </h3>
              <p className="text-xs text-emerald-800">
                {lang === 'bn' 
                  ? 'আপনার বার্তা পৌঁছেছে। ধন্যবাদ!' 
                  : 'Your message has been received. Thank you!'}
              </p>
              <button
                onClick={() => setFormSubmitted(false)}
                className="mt-2 text-xs font-semibold text-emerald-900 underline"
              >
                {lang === 'bn' ? 'আরেকটি বার্তা লিখুন' : 'Send another inquiry'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitContact} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="contact-name" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'আপনার নাম *' : 'Your Full Name *'}
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: আব্দুল্লাহ আল মামুন' : 'e.g. Abdullah Al Mamun'}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'ইমেইল অ্যাড্রেস *' : 'Email Address *'}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                </div>
              </div>

              <div className="text-xs">
                <label htmlFor="contact-subject" className="block font-medium text-stone-700 mb-1">
                  {lang === 'bn' ? 'বিষয় (পরীক্ষা/রিসোর্স অনুরোধ/অন্যান্য)' : 'Inquiry Subject'}
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={formSubject}
                  onChange={(e) => setFormSubject(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: ৯৫তম পরীক্ষার সমাধান নোট অনুরোধ' : 'e.g., Question paper inquiry'}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                />
              </div>

              <div className="text-xs">
                <label htmlFor="contact-message" className="block font-medium text-stone-700 mb-1">
                  {lang === 'bn' ? 'আপনার বার্তা বা প্রশ্ন লিখুন *' : 'Your Message / Resource Request *'}
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={formMessage}
                  onChange={(e) => setFormMessage(e.target.value)}
                  placeholder={lang === 'bn' ? 'আপনার প্রয়োজনীয় তথ্য বিস্তারিত লিখুন...' : 'Write your question or request...'}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                />
              </div>

              <button
                type="submit"
                disabled={formSending}
                className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-700 disabled:bg-stone-400 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-2 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {formSending
                    ? (lang === 'bn' ? 'পাঠানো হচ্ছে…' : 'Sending…')
                    : (lang === 'bn' ? 'বার্তা পাঠান' : 'Submit Inquiry')}
                </span>
              </button>

              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* Write for Us / Submit Article Page */}
      {page === 'submit-article' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-xs space-y-6">
          <div className="border-b border-stone-200 pb-4">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
              {lang === 'bn' ? 'অতিথি লেখক' : 'Guest Writers'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
              {lang === 'bn' ? 'লেখা পাঠান' : 'Write for Us'}
            </h1>
            <p className="text-sm text-stone-600 mt-2 font-bengali">
              {lang === 'bn'
                ? 'DIB, JAIBB/DAIBB, ইসলামী ব্যাংকিং বা ইসলামী অর্থনীতি নিয়ে আপনার লেখা এই সাইটে প্রকাশ করা হয়। আপনার লেখা প্রকাশ পেলে আপনার নামসহ দেখানো হবে, আর আপনি নিজেও সেটা শেয়ার করতে পারবেন।'
                : 'Write about DIB, JAIBB/DAIBB, Islamic banking or Islamic economics and get published on this site — with your name as the author.'}
            </p>
          </div>

          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs leading-relaxed space-y-2 font-bengali">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <PenLine className="w-4 h-4 text-amber-700" />
              {lang === 'bn' ? 'লেখা পাঠানোর নিয়ম' : 'Submission rules'}
            </h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>{lang === 'bn' ? 'লেখা অবশ্যই আপনার নিজের হতে হবে — অন্যের লেখা বা কপি করা লেখা গ্রহণ করা হয় না।' : 'The writing must be your own — copied work is not accepted.'}</li>
              <li>{lang === 'bn' ? 'বিষয় হতে হবে DIB, JAIBB/DAIBB, ইসলামী ব্যাংকিং, ইসলামী অর্থনীতি বা ইসলামিক বিষয় সংক্রান্ত।' : 'Topic must be DIB, JAIBB/DAIBB, Islamic banking, Islamic economics or Islamic topics.'}</li>
              <li>{lang === 'bn' ? 'তথ্য, সংখ্যা ও সূত্র যাচাইযোগ্য হতে হবে — ভুল তথ্য থাকলে লেখা প্রকাশ করা হবে না।' : 'Facts, figures and references must be verifiable — wrong information will not be published.'}</li>
              <li>{lang === 'bn' ? 'পুরো লেখা AI দিয়ে তৈরি করা যাবে না — নিজের ভাষায় লিখুন।' : 'Do not submit fully AI-generated text — write in your own words.'}</li>
              <li>{lang === 'bn' ? 'প্রতিটি লেখা প্রকাশের আগে যাচাই করা হয়; প্রয়োজনে সম্পাদনা করা হতে পারে। যাচাইয়ে উত্তীর্ণ না হলে প্রকাশ করা হবে না।' : 'Every submission is reviewed before publishing and may be edited. Submissions that fail review are not published.'}</li>
              <li>{lang === 'bn' ? 'আপাতত লেখার জন্য কোনো পারিশ্রমিক দেওয়া হয় না — প্রকাশিত লেখায় আপনার নাম লেখক হিসেবে থাকবে।' : 'No payment is offered for submissions at this time — published pieces carry your name as the author.'}</li>
              <li>{lang === 'bn' ? 'লেখার সাথে অবশ্যই রেফারেন্স দিতে হবে — প্রতিটি তথ্যের উৎস উল্লেখ করুন (বইয়ের নাম ও লেখক, বাংলাদেশ ব্যাংকের সার্কুলার নম্বর, কুরআন-হাদিসের ক্ষেত্রে সূরা ও আয়াত নম্বর বা হাদিস গ্রন্থ ও নম্বর)। রেফারেন্স ছাড়া লেখা গ্রহণ করা হয় না।' : 'References are required — cite the source of every fact (book name and author, Bangladesh Bank circular number, and for Quran-Hadith the surah and ayah numbers or the hadith collection and number). Submissions without references are not accepted.'}</li>
              <li>{lang === 'bn' ? 'লেখা কমপক্ষে ৩০০ শব্দের হতে হবে; ভালো হয় ৮০০–১,৫০০ শব্দের মধ্যে হলে। খুব ছোট লেখা গ্রহণ করা হয় না।' : 'Articles must be at least 300 words; 800–1,500 words is ideal. Very short pieces are not accepted.'}</li>
            </ul>
          </div>

          {subSubmitted ? (
            <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" />
              <h3 className="font-bold text-emerald-950 text-base">
                {lang === 'bn' ? 'আপনার লেখাটি জমা হয়েছে!' : 'Your submission has been received!'}
              </h3>
              <p className="text-xs text-emerald-800">
                {lang === 'bn'
                  ? 'যাচাই শেষে প্রকাশযোগ্য হলে আপনার লেখাটি সাইটে প্রকাশ করা হবে। ৩–৭ কর্মদিবসের মধ্যে রিভিউ করা হয়। ধন্যবাদ!'
                  : 'We will review it and publish it if it passes review — usually within 3–7 working days. Thank you!'}
              </p>
              <button
                onClick={() => setSubSubmitted(false)}
                className="mt-2 text-xs font-semibold text-emerald-900 underline"
              >
                {lang === 'bn' ? 'আরেকটি লেখা পাঠান' : 'Submit another piece'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitArticle} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="submit-name" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'আপনার নাম *' : 'Your Full Name *'}
                  </label>
                  <input
                    id="submit-name"
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: আব্দুল্লাহ আল মামুন' : 'e.g. Abdullah Al Mamun'}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                </div>
                <div>
                  <label htmlFor="submit-email" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'ইমেইল অ্যাড্রেস *' : 'Email Address *'}
                  </label>
                  <input
                    id="submit-email"
                    type="email"
                    required
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="user@example.com"
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="submit-whatsapp" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'WhatsApp নম্বর (ঐচ্ছিক)' : 'WhatsApp Number (optional)'}
                  </label>
                  <input
                    id="submit-whatsapp"
                    type="tel"
                    value={subWhatsapp}
                    onChange={(e) => setSubWhatsapp(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: 01XXXXXXXXX' : 'e.g. 01XXXXXXXXX'}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                  <p className="text-stone-500 mt-1">
                    {lang === 'bn'
                      ? 'লেখা প্রকাশিত হলে WhatsApp-এ জানানো হবে। নম্বরটি শুধু এডমিন দেখবেন, সাইটে প্রকাশ করা হবে না।'
                      : 'We will let you know on WhatsApp when your article is published. Only the admin sees this number; it is never shown on the site.'}
                  </p>
                </div>
                <div>
                  <label htmlFor="submit-profession" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'আপনার পেশা (ঐচ্ছিক)' : 'Your Profession (optional)'}
                  </label>
                  <input
                    id="submit-profession"
                    type="text"
                    value={subProfession}
                    onChange={(e) => setSubProfession(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: ব্যাংকার, শিক্ষক, ছাত্র' : 'e.g. Banker, Teacher, Student'}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label htmlFor="submit-title" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'লেখার শিরোনাম *' : 'Article Title *'}
                  </label>
                  <input
                    id="submit-title"
                    type="text"
                    required
                    value={subTitle}
                    onChange={(e) => setSubTitle(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: মুদারাবা ও মুশারাকার পার্থক্য' : 'e.g. Mudaraba vs Musharaka'}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  />
                </div>
                <div>
                  <label htmlFor="submit-category" className="block font-medium text-stone-700 mb-1">
                    {lang === 'bn' ? 'বিষয় (ক্যাটাগরি)' : 'Category'}
                  </label>
                  <select
                    id="submit-category"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                  >
                    <option value="">{lang === 'bn' ? 'বেছে নিন' : 'Choose one'}</option>
                    <option value="DIB Part 1">DIB পার্ট ১</option>
                    <option value="DIB Part 2">DIB পার্ট ২</option>
                    <option value="JAIBB/DAIBB">JAIBB / DAIBB</option>
                    <option value="Islamic Economics">ইসলামী অর্থনীতি</option>
                    <option value="Islamic Topics">ইসলামিক বিষয়</option>
                    <option value="Other">অন্যান্য</option>
                  </select>
                </div>
              </div>

              <div className="text-xs">
                <label htmlFor="submit-content" className="block font-medium text-stone-700 mb-1">
                  {lang === 'bn' ? 'আপনার লেখা *' : 'Your Article *'}
                </label>
                <textarea
                  id="submit-content"
                  rows={12}
                  required
                  value={subContent}
                  onChange={(e) => setSubContent(e.target.value)}
                  placeholder={lang === 'bn' ? 'আপনার লেখাটি এখানে লিখুন। শিরোনাম, ভূমিকা, মূল আলোচনা ও উপসংহার — পয়েন্ট আকারে লিখতে পারেন। তথ্যের সূত্র থাকলে শেষে লিখে দিন।' : 'Write your article here, with headings and points. Add your sources at the end.'}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                />
                {/* Live word counter (rule 8: minimum 300 words) */}
                <p className={`mt-1 font-semibold ${subWordCount > 0 && subWordCount < 300 ? 'text-red-700' : 'text-stone-500'}`}>
                  {lang === 'bn'
                    ? `${toBengaliNumerals(subWordCount)} শব্দ${subWordCount < 300 ? ` — কমপক্ষে ৩০০ শব্দ লিখুন (আরও ${toBengaliNumerals(300 - subWordCount)} শব্দ বাকি)` : ' — ন্যূনতম শব্দসংখ্যা পূরণ হয়েছে'}`
                    : `${subWordCount} words${subWordCount < 300 ? ` — at least 300 words required (${300 - subWordCount} more to go)` : ' — minimum word count met'}`}
                </p>
              </div>

              {/* References (rule 7: mandatory) */}
              <div className="text-xs">
                <label htmlFor="submit-references" className="block font-medium text-stone-700 mb-1">
                  {lang === 'bn' ? 'তথ্যসূত্র (আবশ্যক) *' : 'References (required) *'}
                </label>
                <textarea
                  id="submit-references"
                  rows={3}
                  required
                  value={subReferences}
                  onChange={(e) => setSubReferences(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: বইয়ের নাম ও লেখক, বা বাংলাদেশ ব্যাংক সার্কুলার নম্বর' : 'e.g. book name and author, or Bangladesh Bank circular number'}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-lg text-stone-900 focus:outline-emerald-800"
                />
                <p className="text-stone-500 mt-1">
                  {lang === 'bn'
                    ? 'বই + লেখক, বা বাংলাদেশ ব্যাংক সার্কুলার নম্বর, বা কুরআন-হাদীসের সূরা:আয়াত / হাদীস গ্রন্থ + নম্বর লিখুন'
                    : 'Write the book + author, or the Bangladesh Bank circular number, or the Quran-Hadith surah:ayah / hadith collection + number'}
                </p>
              </div>

              <button
                type="submit"
                disabled={subSending}
                className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-700 disabled:bg-stone-400 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-2 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {subSending
                    ? (lang === 'bn' ? 'পাঠানো হচ্ছে…' : 'Sending…')
                    : (lang === 'bn' ? 'লেখা জমা দিন' : 'Submit Article')}
                </span>
              </button>

              {subError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{subError}</span>
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {/* Privacy Policy & Terms */}
      {page === 'privacy' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-xs space-y-6">
          <div className="border-b border-stone-200 pb-4">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
              Legal & Compliance
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
              Privacy Policy & Terms of Service
            </h1>
            <p className="text-xs text-stone-500 mt-1">Last updated: October 2026</p>
          </div>

          <div className="prose text-stone-700 text-sm leading-relaxed space-y-4">
            <h3 className="font-bold text-stone-900">1. Information Collection and Educational Usage</h3>
            <p>
              Islamic Knowledge & Banking Library operates under strict educational fair-use principles. We do not sell or monetize personal data. Cookies are strictly utilized for saving your preferred language, reading preferences, and bookmark state.
            </p>

            <h3 className="font-bold text-stone-900">2. Google AdSense & Third-Party Advertising Policy</h3>
            <p>
              In compliance with Google AdSense program policies, all sponsored placements are clearly labeled as "Advertisement" and kept separate from primary action and download triggers. We do not engage in misleading ad placements, pop-unders, or deceptive download prompts.
            </p>

            <h3 className="font-bold text-stone-900">3. Copyright & Intellectual Property Protection</h3>
            <p>
              The study materials and model solutions provided are compiled by independent educators for examination preparation under fair educational use. We respect copyright laws. If you represent an academic publisher and believe a document violates copyright, please contact us immediately for prompt de-indexing.
            </p>
          </div>
        </div>
      )}

      {/* Disclaimer Page */}
      {page === 'disclaimer' && (
        <div className="bg-white rounded-2xl border border-stone-200 p-8 shadow-xs space-y-6">
          <div className="border-b border-stone-200 pb-4">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
              {lang === 'bn' ? 'আইনি দায়মুক্তি ও ঘোষণা' : 'Academic Disclaimer'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
              {lang === 'bn' ? 'দায়মুক্তি ও কপিরাইট পলিসি' : 'Disclaimer & Examination Integrity'}
            </h1>
          </div>

          <div className="prose text-stone-700 text-sm leading-relaxed space-y-4 font-bengali">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong>{lang === 'bn' ? 'আইবিবি (IBB) সংক্রান্ত স্পষ্টীকরণ:' : 'Official Clarification:'}</strong>{' '}
                {lang === 'bn'
                  ? 'এই ওয়েবসাইটটি ইনস্টিটিউট অব ব্যাংকার্স, বাংলাদেশ (IBB) বা কোনো নির্দিষ্ট ব্যাংকের সরাসরি প্রাতিষ্ঠানিক মুখপাত্র নয়। এটি শিক্ষার্থীদের সুবিধার্থে একটি উন্মুক্ত ও নিরপেক্ষ স্টাডি পোর্টাল।'
                  : 'This portal is an independent academic repository for educational purposes and is not directly operated by or officially endorsed by the Institute of Bankers, Bangladesh (IBB).'}
              </div>
            </div>

            <p>
              {lang === 'bn'
                ? '১. সমাধানকৃত প্রশ্নাবলি ও মডেল উত্তরগুলো পরীক্ষার্থীদের রিভিশন ও অধ্যয়নের সুবিধার্থে তৈরি করা হয়েছে। পরীক্ষার খাতায় লেখার সময় পরীক্ষার্থীদের নিজস্ব যুক্তি ও বাংলাদেশ ব্যাংকের সর্বশেষ সার্কুলার যাচাই করে নেওয়ার পরামর্শ দেওয়া হচ্ছে।'
                : '1. Model solutions and study guides are compiled for examination revision. Students should corroborate answers with updated Bangladesh Bank prudential circulars.'}
            </p>
            <p>
              {lang === 'bn'
                ? '২. এই ওয়েবসাইটে কোনো প্রকার পাইরেটেড বা বাণিজ্যিক সফটওয়্যার শেয়ার করা হয় না। সকল পিডিএফ শিক্ষামূলক রেফারেন্স ও গবেষণার অংশ।'
                : '2. All resources are intended strictly for individual educational study under academic fair-use doctrine.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
