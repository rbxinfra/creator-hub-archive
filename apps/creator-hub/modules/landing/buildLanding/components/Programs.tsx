/* oxlint-disable rbx/no-hardcoded-translation-string -- Program owners confirmed this landing page is English-only. */
import { resolveUrl } from '@rbx/env-utils';
import { clsx as cx } from '@rbx/foundation-ui';
import { Flex } from '@modules/miscellaneous/components/Flex';
import ProgramCard, { type Program } from './ProgramCard';
import Section from './Section';
import layoutStyles from './Layout.module.css';

export const PROGRAMS_SECTION_ID = 'Programs';

const jumpstartDetails = [
  {
    id: 'benefits',
    label: 'What’s in it for you?',
    details:
      '\n\nFor selected projects, you get direct access to Roblox staff and the Jumpstart community to help take a bold idea from concept to launch.\n\n#### Hands-on support from Roblox\n\n- Expert guidance on core loop, monetization, performance, and launch from Roblox and the Jumpstart creator community.\n\n- Assistance navigating, optimizing, and unblocking your work in Roblox Studio\n\n#### Promotional marketing support:\n\n- Homepage curation for select projects with prominent placement to boost exposure through a new Standout Games sort\n\n#### Access to technology and tools\n\n- Early access to upcoming Roblox Engine, Studio, and AI features\n\n',
  },
  {
    id: 'looking-for',
    label: 'What are we looking for?',
    details:
      '\n\nNew and existing Roblox creators who are interested in building a novel game:\n\n- Have a clear, novel game concept that feels fresh and can invite more 18+ players to Roblox—new genres, new gameplay patterns, or a distinctive look and feel.\n\n- A small, committed team (or solo dev) ready to move fast, iterate, and ship.\n\n- Openness to feedback and a willingness to adapt as you learn the Roblox toolset and hear from players and Roblox staff.\n\n',
  },
  {
    id: 'dates',
    label: 'Important Dates',
    details:
      '\n\nApplications are open now!\n\nThe Jumpstart Program operates year-round with no fixed groups or deadlines:\n\n- Reviews: Conducted on a rolling basis\n\n- Start date: Apply whenever you’re ready\n\nPlease note: spots are limited. The program will support as many teams as possible.\n\n',
  },
];

const incubatorDetails = [
  {
    id: 'benefits',
    label: 'What’s in it for you?',
    details:
      '\n\nFor selected projects:\n\n#### 1. Hands‑on support from Roblox\n\n- Dedicated program leads who help keep your scope realistic, milestones sharp, and roadmap aligned\n\n- Access to Roblox engineers in networking, performance, scaling, data, and security\n\n- 1:1 Game design reviews on core loop, progression, economy, and retention\n\n- Visual and technical advice from Roblox artists\n\n- Analytics and launch support from industry and Roblox veterans\n\n#### 2. Access to technology and tools\n\n- Early access to upcoming Roblox Engine, Studio, and AI features\n\n- Performance budgets and architecture guidance to scale effectively\n\n- A direct line into the platform team - your needs and feedback help shape our platform\n\n#### 3.Promotional marketing support\n\n- Homepage curation for select projects with prominent placement to boost exposure through a new Standout Games sort\n\n- Unique marketing opportunities to audiences, channels and investors\n\n#### 4. Access to Roblox HQ\n\n- Dedicated Temporary desk space at HQ for teams who wish to work on-site, collaboration spaces with other Incubator teams and Roblox staff, free onsite breakfast and lunch Monday–Friday, and more. (Space is limited - Apply early and see FAQ for details.)\n\n#### 5. A community of talented creator teams\n\n- A cohort of peer studios ready to support each other\n\n- Access to a network of notable creators and alumni\n\n- Structured resources - shared channels, structured critique and playtests\n\n',
  },
  {
    id: 'looking-for',
    label: 'What are we looking for?',
    details:
      '\n\nRoblox Incubator is for creators, both Roblox native and off-platform, who are committed to building on the platform and looking for the fastest, most engaged Roblox experience to get them there. The program is aimed at experienced, agile and highly motivated teams who have a vision and are ready to commit full‑time for at least three months. You’re a strong fit if you:\n\n- Are highly motivated to build an ambitious game that feels revolutionary for Roblox in genre, mechanics, depth, fidelity, or audience.\n\n- Have shipped before on Roblox, or have a proven track record outside of Roblox\n\n- Can dedicate a core team to making weekly progress\n\n- Are energized by a disciplined, fast-iteration and intensive sprint\n\n- Are excited to become a part of a supportive community\n\n- Understand the value of failing fast and knows how to use AI effectively to get there\n\n- Have a playable prototype or vertical slice that demonstrates your core loop (strongly preferred)\n\n',
  },
  {
    id: 'dates',
    label: 'Important Dates',
    details:
      '\n\nThe first 2027 Incubator cohort will follow this timeline:\n\n- Applications live: November 9th, 2026\n\n- Application deadline: December 7, 2026 (Applications are still open while we review. Submit yours soon.)\n\n- Candidate selections: December 16th, 2026\n\n- Program begins: Targeted to kick-off on January 11th, 2027\n\nSubmissions received later than December 10th will be considered for the next cohort, targeted to begin early April.\n\n',
  },
  {
    id: 'FAQ',
    label: 'FAQ',
    details:
      "\n\n#### When will the program start?\n\nSee the Important Dates section for the program’s target start date. Teams who are selected will receive more detailed information on timing, onboarding, and next steps once final decisions have been made.\n\n#### Will I get paid to participate in the Incubator?\n\nNo, participants do not receive game compensation, tech stipends, reimbursement for any travel, relocation, commuting, and technical expenses. Instead, the program provides value through mentorship and increased platform visibility. Additionally, teams may gain direct exposure to investors, brand partners and top developers.\n\n#### Do I need to attend in person?\n\nAttendance in person is entirely optional. The program is designed to be fully-remote friendly.\n\n#### Can my team work out of Roblox HQ?\n\nYes, for participants who wish to work on-site, we offer optional office and community space at Roblox HQ. However, space is highly limited for the 2027 cohort. We’ll coordinate whether your team wants to build on-site for a full 3-month sprint, or just drop in for a partial visit.\n\n#### Is the program open to all countries?\n\nPlease see the application form for eligibility requirements.\n\n#### Do I need a visa to visit Roblox HQ?\n\nThe Incubator is remote-friendly, and in-person attendance is optional. If your team is based outside the United States and wants to attend program events at Roblox HQ (such as orientation, milestone reviews, or demo days), you may need a visa depending on your nationality.\n\nVisa requirements vary by country and individual circumstances. We recommend reviewing the U.S. Department of State's [visa information]({visaUrl}) for your country before planning any travel.\n\nFor participants accepted into the program who wish to visit HQ, Roblox may provide business invitation letters and other forms of visa travel coordination support.\n\nVisa support is subject to availability and does not guarantee visa approval, which is determined by the U.S. government. All travel and lodging costs are the participant's responsibility.\n\n#### I will be a full time student during the Program. Can I still participate in the Incubator?\n\nWhile we welcome applications from students, this is an intensive program that requires significant time and commitment, and recommend that full-time students carefully assess whether they can dedicate the substantial effort required to participate.\n\n#### How does Roblox select which teams participate in the Incubator program?\n\nCandidates will be evaluated on their team competency demonstrated through their thorough application, pitch decks, and a clear game development roadmap. Additionally, aimed at developers who are ready to elevate the platform with 'meaningfully new' concepts that challenge existing standards in genre, depth, fidelity, or audience.\n\n#### How will I know if I move forward in the application process, or made it into the program?\n\nAll applications will be responded to by deadlines provided in the Important Dates section. By then you and your team will be informed whether you are selected to move forward or have been accepted into the program. All updates will be shared to the leads' email address from an official Roblox address (@roblox.com).\n\n#### Will my team and I be allowed to announce we’ve been accepted into the program?\n\nOnce all teams have been selected and agreements have been finalized, the Roblox team will coordinate with you on announcement timing so that the participants can share the news.\n\n".replace(
        '{visaUrl}',
        resolveUrl('usVisaInformation', process.env.targetEnvironment, process.env.buildTarget),
      ),
  },
];

const allPrograms: Program[] = [
  {
    title: 'Jumpstart',
    subtitle: 'Interested in building a novel game? Start building today with our help.',
    applyUrl: 'https://survey.roblox.com/jfe/form/SV_a5fvz9Y4204yfMa',
    contents: [
      {
        iconName: 'icon-regular-person-with-smaller-person',
        description: 'New to Roblox, or native creators exploring a novel game concept',
      },
      {
        iconName: 'icon-regular-book-open',
        description: 'Flexible timelines at your own pace',
      },
      {
        iconName: 'icon-regular-paper-airplane',
        description:
          'Designed to support teams with various experience levels to fast-track and unblock',
      },
    ],
    details: jumpstartDetails,
  },
  {
    title: 'Incubator',
    subtitle:
      'Get the most accelerated, responsive access to dedicated Roblox support, to get a novel game to market fast.',
    applyUrl: resolveUrl(
      'incubatorApplication',
      process.env.targetEnvironment,
      process.env.buildTarget,
    ),
    contents: [
      {
        iconName: 'icon-regular-person-graduate',
        description: 'Proven native creators, or off-platform teams with strong commitment',
      },
      {
        iconName: 'icon-regular-three-people',
        description:
          'Choice of two 3-month, full-time intensive sprints, one to build and validate gameplay, and one to launch and scale',
      },
      {
        iconName: 'icon-regular-bullet-flying',
        description:
          'Designed to accelerate path from vision/prototype to successful launch, along a gate-checked path',
      },
    ],
    details: incubatorDetails,
  },
];

export default function Programs() {
  return (
    <Section
      id={PROGRAMS_SECTION_ID}
      title='Programs'
      subtitle='We’ve created two new programs to help you pioneer the next generation of novel games on Roblox and invite more 18+ players to Roblox. See below for more about what we’re looking for.'
      spacingClassName={layoutStyles.programsSpacing}>
      <Flex className={cx('gap-xxlarge', layoutStyles.programsRow)}>
        {allPrograms.map((program) => (
          <ProgramCard key={program.title} className={layoutStyles.programsRowCard} {...program} />
        ))}
      </Flex>
    </Section>
  );
}
