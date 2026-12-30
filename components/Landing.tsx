import LoginButton from "./LoginButton";
import ThemeToggle from "./ThemeToggle";

export default function Landing({ authError }: { authError?: boolean }) {
  return (
    <main className="page">
      <header className="header">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4 M3 5v14a2 2 0 0 0 2 2h16v-5 M18 12a2 2 0 0 0 0 4h4v-4Z" />
            </svg>
          </div>
          <div>
            <h1>দৈনিক খরচ ট্র্যাকার</h1>
            <p>প্রতিদিনের খরচ লিখুন, মাস শেষে পুরো হিসাব দেখুন</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <section className="kpi-board" aria-label="পরিচিতি">
        <p className="kpi-main-label">আপনার নিজের হিসাব, শুধু আপনারই</p>
        <p className="kpi-main-value">খরচ লিখুন সহজ বাংলায়</p>
        <div className="kpi-tiles">
          <div className="kpi-tile">
            <p>দ্রুত লিখুন</p>
            <strong>“খাবার ১৮০, বাস ভাড়া ২০”</strong>
          </div>
          <div className="kpi-tile">
            <p>মাসের হিসাব</p>
            <strong>মোট, গড় আর বিভাগ অনুযায়ী</strong>
          </div>
          <div className="kpi-tile">
            <p>আলাদা ও সুরক্ষিত</p>
            <strong>প্রত্যেকের হিসাব শুধু তারই</strong>
          </div>
        </div>
      </section>

      <section className="card login-card" aria-label="লগইন">
        <h2>শুরু করুন</h2>
        <p className="muted">
          Google অ্যাকাউন্ট দিয়ে লগইন করলেই আপনার নিজের খালি হিসাবের খাতা
          তৈরি হয়ে যাবে। অন্য কেউ আপনার খরচ দেখতে পারবে না।
        </p>
        {authError && (
          <p className="feedback-err" role="alert">
            লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।
          </p>
        )}
        <LoginButton />
      </section>
    </main>
  );
}
