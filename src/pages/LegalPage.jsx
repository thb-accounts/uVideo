import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'

const policies = {
  privacy: {
    title: 'Privacy Policy',
    intro:
      'I run MPlace Videos independently as an individual. This policy explains how I handle information when you watch, create or share content here.',
    sections: [
      [
        'Accounts and public profiles',
        'You can browse public videos without signing in. If you sign in, Firebase Authentication processes your credentials or Google sign-in. I use your account ID, email and profile information to provide account features. Your username, avatar, bio, published videos and Blinks may be visible to anyone. Avoid including private details in them.',
      ],
      [
        'Activity and safety',
        'The service processes searches, video requests, likes, completion records, reports and ad interactions to deliver results, show engagement, track progress, measure ad performance and address abuse. Moderators may see account details, including email addresses, when reviewing reports. Hosting and media services may receive your IP address, browser information and request times.',
      ],
      [
        'Creator verification',
        'You must be at least 15 to upload. If you request verification by email, I receive your message and address. Didit may ask for an identity document and camera capture to check your age. The service receives verification information and records your session ID, status and related dates. Review Didit’s notice before continuing. Never send identity documents by email.',
      ],
      [
        'Hosting and external services',
        'Supabase supports data storage. Bunny Stream and Cloudinary may process uploaded media. Embedded YouTube players and the Myinstants soundboard can send requests directly to those providers, which may use cookies under their own policies. Providers may process information outside your country. Information may also be disclosed when legally required or necessary to protect users.',
      ],
      [
        'Storage on your device',
        'Browser storage keeps sign-in state, preferences and offline media. MPlace Videos may automatically save a selection of videos for offline use. Open Downloads to turn off automatic saving or remove copies. On shared devices, sign out and clear downloads before leaving. The local editor processes your source file on your device unless you separately upload it.',
      ],
      [
        'Retention and your choices',
        'I keep account and content records while needed to provide the service. Some records may remain longer in backups or for safety, disputes or legal obligations. Public copies others have saved may remain after removal. You can edit your profile and remove your own videos.',
      ],
      [
        'Privacy requests',
        'Depending on where you live, you may have rights to access, correct, export or delete your data, restrict or object to processing, withdraw consent or complain to a privacy authority. Email me to request help, close an account or raise a concern about a child’s information. I may need to verify your identity before acting.',
      ],
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro:
      'These terms are between you and me, the individual who independently operates MPlace Videos. By using the service, you agree to these terms. If you disagree, please stop using it.',
    sections: [
      [
        'Who can use the service',
        'You must meet the minimum age required by the laws where you live and have permission from a parent or guardian where required. Uploading requires age verification and a minimum age of 15. Other publishing permissions still apply.',
      ],
      [
        'Your account',
        'Provide accurate information, protect your sign-in details and tell me promptly about unauthorized access. Do not impersonate anyone, use another person’s account without permission or bypass verification or access controls.',
      ],
      [
        'Your content and permissions',
        'You keep the rights you own in your content. Only upload material you have permission to share, including music, footage and images of other people. You grant me a nonexclusive, worldwide, royalty-free license to host, copy, format, stream and display it through MPlace Videos, including through service providers and supported offline viewing. This permission ends when the content is removed, subject to reasonable backup periods and copies already saved by viewers.',
      ],
      [
        'Watching and sharing',
        'Use the playback, sharing and offline tools as provided. A download for personal viewing does not give you permission to republish or sell someone else’s work. Third-party players, links, advertisements and external services may have their own terms.',
      ],
      [
        'Community safety',
        'Do not post illegal, exploitative, threatening or infringing material. Do not harass people, disclose private information without permission, distribute malware, manipulate engagement or interfere with the service.',
      ],
      [
        'Reports and review',
        'I may restrict access, remove content or suspend accounts to address violations, safety risks or legal requirements. To report a problem, raise a copyright concern or ask for a decision to be reviewed, email me with the relevant link, an explanation and a way to contact you. For copyright claims, identify the original work and your authority to act.',
      ],
      [
        'Availability and responsibility',
        'The service may change or be interrupted. Keep your own copies of important work. To the extent permitted by law, the service is provided as available without a guarantee of uninterrupted access. Nothing in these terms limits rights or liabilities that the law does not allow either of us to exclude.',
      ],
    ],
  },
}

export default function LegalPage({ policy }) {
  const { title, intro, sections } = policies[policy]
  const other = policy === 'privacy' ? 'terms' : 'privacy'
  useEffect(() => {
    const previous = document.title
    document.title = title + ' · MPlace Videos'
    window.scrollTo(0, 0)
    return () => {
      document.title = previous
    }
  }, [title])
  return (
    <main className="mx-auto max-w-3xl px-5 py-8 sm:px-10 sm:py-12">
      <BrandLogo />
      <article className="mt-10 space-y-7">
        <header className="border-b border-white/15 pb-6">
          <p className="eyebrow">Draft for review</p>
          <h1 className="my-3 text-3xl font-bold sm:text-4xl">{title}</h1>
          <p className="leading-7">{intro}</p>
        </header>
        {sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="mb-2 text-xl font-semibold">{heading}</h2>
            <p className="leading-7 text-zinc-300">{body}</p>
          </section>
        ))}
        <section>
          <h2 className="mb-2 text-xl font-semibold">Updates and contact</h2>
          <p className="leading-7 text-zinc-300">
            I’ll post revisions here and give additional notice where required by law. For questions or
            requests, email{' '}
            <a className="brand-accent-text underline" href="mailto:hello@unrealcake8.site">
              hello@unrealcake8.site
            </a>
            .
          </p>
        </section>
      </article>
      <footer className="mt-9 flex flex-wrap justify-between gap-4 border-t border-white/15 pt-6 text-sm">
        <Link className="hover:underline" to="/">
          Back to videos
        </Link>
        <Link className="brand-accent-text hover:underline" to={'/' + other}>
          {policies[other].title}
        </Link>
      </footer>
    </main>
  )
}
