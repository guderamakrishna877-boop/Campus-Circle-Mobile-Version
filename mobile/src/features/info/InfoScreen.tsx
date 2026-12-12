import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconName } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

type PageKey = 'about' | 'help' | 'contact' | 'privacy' | 'terms' | 'report-an-issue';

const FAQS = [
  {
    question: 'How do I create and verify my account?',
    answer:
      'Tap Create Account, verify your mobile number with OTP, upload your college ID, fill in your student details, and choose a secure password. Verification status will update after review.',
  },
  {
    question: 'Why is my profile still incomplete?',
    answer:
      'Your account can be active even before every profile field is complete. Add your department, year, and bio to improve trust, visibility, and search discovery.',
  },
  {
    question: 'How do I stay safe while buying or selling?',
    answer:
      'Meet in public campus locations, use in-app messaging, verify the other user’s details, and never accept requests for off-platform payment or personal information.',
  },
  {
    question: 'What do I do if a listing feels suspicious?',
    answer:
      'Report the listing or user directly from the listing page or contact support with screenshots and details so our moderation team can review it.',
  },
];

const HELP_CARDS: { icon: IconName; title: string; body: string; action?: () => void }[] = [
  {
    icon: 'shield-checkmark-outline',
    title: 'Safety center',
    body: 'Pillars, checklists, safe meetup zones and FAQs.',
    action: () => router.push('/safety'),
  },
  {
    icon: 'flag-outline',
    title: 'Report a problem',
    body: 'Listings, students, bugs — with optional screenshots.',
    action: () => router.push('/reports'),
  },
  {
    icon: 'settings-outline',
    title: 'Account settings',
    body: 'Verification, blocked users, notification preferences.',
    action: () => router.push('/settings'),
  },
];

/** Static info pages — copy mirrored from client/src/pages/{About,Help,Contact,Privacy,Terms}. */
export function InfoScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ page: string }>();
  const page = (params.page ?? 'about') as PageKey;
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // report-an-issue is the web /report-an-issue route → in-app reports hub.
  if (page === 'report-an-issue') {
    router.replace('/reports');
    return null;
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.xs, paddingBottom: insets.bottom + spacing.huge },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AppHeader title={TITLES[page] ?? 'Campus Circle'} subtitle={SUBTITLES[page]} />

      {page === 'about' ? (
        <View style={{ gap: spacing.md }}>
          <Paragraph>
            CampusCircle is a student-only marketplace built to make campus life a little easier —
            a place to buy, sell, rent, and exchange the everyday things students need, directly
            within a verified college community.
          </Paragraph>
          <Paragraph>
            We&apos;re a small, growing project focused on getting the fundamentals right: verified
            student accounts, straightforward listings, and a safer way to trade with people on
            your own campus.
          </Paragraph>
          <View style={[styles.badges, { gap: spacing.sm }]}>
            {[
              { icon: 'shield-checkmark-outline', label: 'Verified students' },
              { icon: 'chatbubbles-outline', label: 'In-app chat' },
              { icon: 'flag-outline', label: 'Campus moderation' },
            ].map((badge) => (
              <View
                key={badge.label}
                style={[styles.badge, { backgroundColor: theme.colors.primarySoft }]}
              >
                <Icon name={badge.icon as IconName} size={15} color={theme.colors.primary} />
                <Text style={[styles.badgeText, { color: theme.colors.primary }]}>{badge.label}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {page === 'help' ? (
        <View style={{ gap: spacing.lg }}>
          <Paragraph>
            Need a hand with CampusCircle? This is your hub for account help, marketplace
            guidance, and safety support.
          </Paragraph>

          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text }]}>
              Frequently asked questions
            </Text>
            {FAQS.map((faq, index) => {
              const open = openFaq === index;
              return (
                <View key={faq.question} style={styles.faq}>
                  <Pressable
                    onPress={() => setOpenFaq(open ? null : index)}
                    style={styles.faqHead}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                  >
                    <Text style={[styles.faqQ, { color: theme.colors.text }]}>{faq.question}</Text>
                    <Icon name={open ? 'remove' : 'add'} size={17} color={theme.colors.primary} />
                  </Pressable>
                  {open ? (
                    <Text style={[styles.faqA, { color: theme.colors.textSecondary }]}>
                      {faq.answer}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={{ gap: spacing.sm }}>
            {HELP_CARDS.map((card) => (
              <Pressable
                key={card.title}
                onPress={card.action}
                style={({ pressed }) => [
                  styles.helpCard,
                  {
                    backgroundColor: pressed ? theme.colors.primarySoft : theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <View style={[styles.helpIcon, { backgroundColor: theme.colors.primarySoft }]}>
                  <Icon name={card.icon} size={19} color={theme.colors.primary} />
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.helpTitle, { color: theme.colors.text }]}>{card.title}</Text>
                  <Text style={[styles.helpBody, { color: theme.colors.textSecondary }]}>{card.body}</Text>
                </View>
                <Icon name="chevron-forward" size={17} color={theme.colors.textTertiary} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {page === 'contact' ? (
        <View style={{ gap: spacing.md }}>
          <Paragraph>
            Have a question, suggestion, or feedback about CampusCircle? We&apos;d like to hear
            from you — a dedicated contact form is on its way.
          </Paragraph>
          <Paragraph>In the meantime, use the Report an Issue page for anything urgent or safety-related.</Paragraph>
          <Pressable
            onPress={() => router.push('/reports')}
            style={({ pressed }) => [
              styles.cta,
              { backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary },
            ]}
          >
            <Icon name="flag-outline" size={18} color="#FFFFFF" />
            <Text style={styles.ctaText}>Open Report an Issue</Text>
            <Icon name="chevron-forward" size={17} color="#FFFFFF" />
          </Pressable>
        </View>
      ) : null}

      {page === 'privacy' ? (
        <View style={{ gap: spacing.md }}>
          <Paragraph>
            CampusCircle collects the information needed to run a verified student marketplace:
            your mobile number, student details, and a college ID photo used solely to confirm
            your student status.
          </Paragraph>
          <Paragraph>
            Your college ID image is stored privately and is never shown publicly or shared with
            other users — only reviewed for verification purposes. Your hall ticket number is
            never displayed on your public profile or on any listing.
          </Paragraph>
          <Paragraph>
            This page is a placeholder summary while a complete privacy policy is finalized.
          </Paragraph>
          <View style={[styles.note, { backgroundColor: theme.colors.surfaceSunken }]}>
            <Icon name="lock-closed-outline" size={16} color={theme.colors.textSecondary} />
            <Text style={[styles.noteText, { color: theme.colors.textSecondary }]}>
              On mobile, your access token is stored in the device keychain (SecureStore), never
              in plain app storage. API traffic goes over HTTPS in production.
            </Text>
          </View>
        </View>
      ) : null}

      {page === 'terms' ? (
        <View style={{ gap: spacing.md }}>
          <Paragraph>
            By using CampusCircle, you agree to use the platform respectfully and honestly —
            accurate listings, real student information, and fair dealing with other students.
          </Paragraph>
          <Paragraph>
            CampusCircle is a platform that connects students; it is not a party to transactions
            between users and does not guarantee the condition, safety, or legality of items
            listed.
          </Paragraph>
          <Paragraph>
            This page is a placeholder summary while complete terms are finalized.
          </Paragraph>
        </View>
      ) : null}
    </ScrollView>
  );
}

function Paragraph({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return <Text style={[styles.paragraph, { color: theme.colors.textSecondary }]}>{children}</Text>;
}

const TITLES: Record<string, string> = {
  about: 'About CampusCircle',
  help: 'Help & Support',
  contact: 'Contact Us',
  privacy: 'Privacy Policy',
  terms: 'Terms of Service',
};

const SUBTITLES: Record<string, string> = {
  about: 'The student-only marketplace',
  help: 'Account help, guidance and safety support',
  contact: 'We’d like to hear from you',
  privacy: 'What we collect and why',
  terms: 'Fair dealing on campus',
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, gap: spacing.lg },
  paragraph: { ...typography.body, lineHeight: 23, fontSize: 15 },
  badges: { flexDirection: 'row', flexWrap: 'wrap' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 999,
  },
  badgeText: { ...typography.micro, fontWeight: '700' },
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg },
  cardTitle: { ...typography.h3, marginBottom: spacing.sm },
  faq: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(120,120,128,0.2)',
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  faqQ: { ...typography.bodyStrong, fontWeight: '700', flex: 1, fontSize: 14.5 },
  faqA: { ...typography.caption, fontSize: 13.5, lineHeight: 20 },
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  helpIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  helpTitle: { ...typography.bodyStrong, fontWeight: '700' },
  helpBody: { ...typography.caption, fontSize: 12.5, marginTop: 2 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  ctaText: { ...typography.bodyStrong, color: '#FFFFFF', fontWeight: '800' },
  note: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg },
  noteText: { ...typography.caption, flex: 1, fontSize: 12.5, lineHeight: 18 },
});
