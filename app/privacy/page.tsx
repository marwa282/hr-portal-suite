


export default function PrivacyPolicyPage() {
  return (
    <div className="page-container max-w-3xl mx-auto py-12 px-6 text-ink">
      <h1 className="font-display text-[28px] font-bold mb-2">Privacy Policy</h1>
      <p className="text-inkFaint text-[13.5px] mb-10">Last updated: {new Date().toLocaleDateString()}</p>

      <section className="space-y-3 mb-8">
        <h2 className="text-[18px] font-semibold">1. What we collect</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          HR Portal Suite processes information you and your candidates submit through the platform,
          including company account details (name, contact email), job postings, and candidate
          applications (name, email, phone, skills, and uploaded CV files).
        </p>
      </section>

      <section className="space-y-3 mb-8">
        <h2 className="text-[18px] font-semibold">2. How we store your data</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          Each company&apos;s data — job postings, candidate records, and CV files — is stored in a
          dedicated, isolated workspace (a private spreadsheet and a private file folder) that is not
          accessible to other companies using the platform. CV files are kept private by default and
          can only be viewed by authenticated members of your organization through the platform.
        </p>
      </section>

      <section className="space-y-3 mb-8">
        <h2 className="text-[18px] font-semibold">3. How long we keep it</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          We retain your company&apos;s data for as long as your account remains active. Automated
          weekly backups are kept for disaster-recovery purposes and are subject to the same access
          restrictions as your live data.
        </p>
      </section>

      <section className="space-y-3 mb-8">
        <h2 className="text-[18px] font-semibold">4. Exporting your data</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          You can request a complete copy of your organization&apos;s data — company details, job
          postings, and candidate records — in JSON format at any time from{" "}
          <span className="font-medium">Company Settings → Export My Data</span>.
        </p>
      </section>

      <section className="space-y-3 mb-8">
        <h2 className="text-[18px] font-semibold">5. Deleting your account</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          You may permanently delete your company account at any time from{" "}
          <span className="font-medium">Company Settings → Delete Account</span>. This action removes
          your company record, all job postings, all candidate data, and all uploaded CV files, and
          cannot be undone.
        </p>
      </section>

      <section className="space-y-3 mb-8">
        <h2 className="text-[18px] font-semibold">6. Who can access your data</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          Only authenticated members of your organization can access your company&apos;s data through
          the platform. Data is transmitted over encrypted connections, and API access to your
          workspace is protected by a unique, non-public authentication key.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold">7. Contact</h2>
        <p className="text-[14px] leading-relaxed text-inkSoft">
          Questions about this policy or your data can be directed to your account administrator.
        </p>
      </section>
    </div>
  );
}