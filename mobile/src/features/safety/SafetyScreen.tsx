import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuery } from '@tanstack/react-query';

import * as endpoints from '@/api/endpoints';
import { queryKeys } from '@/api/queryClient';
import { Icon, IconName } from '@/components/ui/Icon';
import { AppHeader } from '@/components/ui/Screen';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useAuth } from '@/features/auth/AuthProvider';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme';

// ---- content mirrored from client/src/pages/Safety/safetyData.js -----------

const PILLARS: { id: string; icon: IconName; title: string; body: string; label?: string }[] = [
  {
    id: 'public',
    icon: 'location-outline',
    title: 'Meet in public campus spots',
    body: 'Choose a visible, busy place and meet during daylight or staffed hours.',
    label: 'Recommended',
  },
  {
    id: 'verify',
    icon: 'card-outline',
    title: 'Verify before you exchange',
    body: 'Take a moment to confirm the person and item before money changes hands.',
  },
  {
    id: 'payments',
    icon: 'wallet-outline',
    title: 'Avoid risky payments',
    body: 'Keep payment simple, in person, and tied to the item you inspected.',
  },
  {
    id: 'chat',
    icon: 'chatbubbles-outline',
    title: 'Keep chats in-app',
    body: 'In-app conversations preserve context and make it easier to report concerns.',
  },
  {
    id: 'privacy',
    icon: 'shield-outline',
    title: 'Protect personal information',
    body: 'Keep your room number, phone, and student ID private in chat.',
  },
  {
    id: 'report',
    icon: 'flag-outline',
    title: 'Report suspicious activity',
    body: 'Flag pressure, unsafe meetups, prohibited items, or misleading listings.',
  },
];

const CHECKLIST_ITEMS = [
  { id: 'verified', label: 'Confirmed student verification badge' },
  { id: 'public', label: 'Picked a public campus spot' },
  { id: 'friend', label: 'Shared the meetup with a friend' },
  { id: 'inspect', label: 'Inspect the item before paying' },
];

const SAFETY_FAQS = [
  {
    question: 'How does CampusCircle verify .edu student accounts?',
    answer:
      'Students can submit both sides of a current campus ID for a private review. The images are not shown on public profiles. A verified badge appears only after the campus team approves the submission.',
  },
  {
    question: 'What happens after I submit a safety report?',
    answer:
      'Your report is saved to a private moderation queue. You can follow its status in My reports. Include a listing or student reference and clear details so the team can review the right context. If anyone is in immediate danger, call local emergency services first.',
  },
  {
    question: 'How do I block a buyer or seller?',
    answer:
      'Open Settings, choose Blocked Users, and review or unblock people there. You can also block someone from the conversation or their profile. Blocking prevents them from messaging you and seeing your active listings.',
  },
  {
    question: 'What items are prohibited on CampusCircle?',
    answer:
      'Do not list weapons, illegal drugs, stolen goods, counterfeit items, live animals, or any item prohibited by campus rules or local law. If you are unsure whether an item is allowed, do not list it and contact the campus team.',
  },
];

const SAFE_ZONES = [
  { name: 'Main Library Lobby', type: 'Public indoor foyer · check staffed access', lighting: 'Prefer bright daytime hours', cctv: 'Ask staff to confirm camera coverage', hours: 'Confirm today’s library hours' },
  { name: 'Student Union Atrium', type: 'Indoor · typically a high-foot-traffic area', lighting: 'Prefer bright, busy periods', cctv: 'Ask staff to confirm camera coverage', hours: 'Confirm access with the student union' },
  { name: 'Campus Security Post', type: 'Official help point · locate it on campus', lighting: 'Use the staffed, visible entrance', cctv: 'Ask campus security about coverage', hours: 'Check the official campus directory' },
  { name: 'Main Cafeteria Entrance', type: 'Public area · choose service hours', lighting: 'Prefer busy, well-lit periods', cctv: 'Coverage varies by campus', hours: 'Confirm cafeteria service hours' },
  { name: 'Engineering Block Reception', type: 'Public reception · request staff visibility', lighting: 'Use the staffed lobby', cctv: 'Ask reception to confirm coverage', hours: 'Confirm the building’s access hours' },
];

/** Safety center — pillars, checklist, FAQ, safe zones, urgent help, my reports. */
export function SafetyScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [zonesOpen, setZonesOpen] = useState(false);
  const [urgentOpen, setUrgentOpen] = useState(false);

  const checkedCount = CHECKLIST_ITEMS.filter((item) => checks[item.id]).length;

  const myReports = useQuery({
    queryKey: queryKeys.myReports,
    queryFn: ({ signal }) => endpoints.listMyReports({ signal }),
    staleTime: 30_000,
  });

  const activeReports = (myReports.data ?? []).filter(
    (report) => report.status === 'PENDING' || report.status === 'UNDER_REVIEW',
  );

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.xs, paddingBottom: insets.bottom + spacing.huge },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <AppHeader
        title="Stay safe on campus"
        subtitle="Verified student-to-student exchanges backed by campus safety tools"
      />

      {/* campus chip */}
      <View style={[styles.campusChip, { backgroundColor: theme.colors.primarySoft }]}>
        <View style={[styles.campusDot, { backgroundColor: theme.colors.primary }]} />
        <View>
          <Text style={[styles.campusLabel, { color: theme.colors.textTertiary }]}>YOUR CAMPUS</Text>
          <Text style={[styles.campusName, { color: theme.colors.text }]}>
            {user?.college?.name ?? 'Campus Circle'}
          </Text>
        </View>
      </View>

      {/* 01 actions */}
      <SectionHeading index="01" title="Get help or track a concern" body="Fast routes to the support tools students use most." />
      <View style={styles.actionRow}>
        <ActionButton
          icon="flag-outline"
          label="Report a problem"
          onPress={() => router.push('/reports')}
        />
        <ActionButton
          icon="document-text-outline"
          label={activeReports.length ? `My reports (${activeReports.length} active)` : 'My reports'}
          onPress={() => router.push('/reports')}
        />
        <ActionButton
          icon="location-outline"
          label="Safe meetup zones"
          onPress={() => setZonesOpen(true)}
        />
        <ActionButton icon="call-outline" label="Urgent help" tone="danger" onPress={() => setUrgentOpen(true)} />
      </View>

      {/* 02 pillars */}
      <SectionHeading index="02" title="A safer exchange, step by step" body="Small choices that help protect you and your campus community." />
      <View style={styles.pillarGrid}>
        {PILLARS.map((pillar) => (
          <View
            key={pillar.id}
            style={[styles.pillar, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
          >
            <View style={styles.pillarTop}>
              <View style={[styles.pillarIcon, { backgroundColor: theme.colors.primarySoft }]}>
                <Icon name={pillar.icon} size={18} color={theme.colors.primary} />
              </View>
              {pillar.label ? (
                <View style={[styles.recommended, { backgroundColor: theme.colors.successSoft }]}>
                  <Text style={[styles.recommendedText, { color: theme.colors.success }]}>{pillar.label}</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.pillarTitle, { color: theme.colors.text }]}>{pillar.title}</Text>
            <Text style={[styles.pillarBody, { color: theme.colors.textSecondary }]}>{pillar.body}</Text>
          </View>
        ))}
      </View>

      {/* 03 checklist */}
      <SectionHeading
        index="03"
        title="Pre-meetup readiness"
        body="A quick check before you head out for an exchange."
        right={`${checkedCount}/4 ${checkedCount === 4 ? 'Ready for safe exchange' : 'ready'}`}
      />
      <View style={[styles.checklistCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <ProgressBar progress={(checkedCount / 4) * 100} />
        {CHECKLIST_ITEMS.map((item) => {
          const checked = Boolean(checks[item.id]);
          return (
            <Pressable
              key={item.id}
              onPress={() => setChecks((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
              style={styles.checkRow}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
            >
              <View
                style={[
                  styles.checkbox,
                  {
                    backgroundColor: checked ? theme.colors.success : theme.colors.surfaceSunken,
                    borderColor: checked ? theme.colors.success : theme.colors.borderStrong,
                  },
                ]}
              >
                {checked ? <Icon name="checkmark" size={13} color="#FFFFFF" /> : null}
              </View>
              <Text
                style={[
                  styles.checkLabel,
                  {
                    color: checked ? theme.colors.text : theme.colors.textSecondary,
                    textDecorationLine: checked ? 'line-through' : 'none',
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
        {checkedCount === 4 ? (
          <View style={[styles.readyBanner, { backgroundColor: theme.colors.successSoft }]}>
            <Icon name="shield-checkmark" size={16} color={theme.colors.success} />
            <Text style={[styles.readyText, { color: theme.colors.success }]}>
              Ready for safe exchange ✓
            </Text>
          </View>
        ) : null}
      </View>

      {/* 04 FAQ */}
      <SectionHeading index="04" title="Trust & safety FAQ" body="Answers to the questions students ask before they trade." />
      <View style={{ gap: spacing.sm }}>
        {SAFETY_FAQS.map((faq, index) => {
          const open = openFaq === index;
          return (
            <View
              key={faq.question}
              style={[styles.faq, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
            >
              <Pressable
                onPress={() => setOpenFaq(open ? null : index)}
                style={styles.faqHead}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
              >
                <Text style={[styles.faqQ, { color: theme.colors.text }]} numberOfLines={2}>
                  {faq.question}
                </Text>
                <Icon name={open ? 'remove' : 'add'} size={18} color={theme.colors.primary} />
              </Pressable>
              {open ? (
                <View style={styles.faqBody}>
                  <Text style={[styles.faqA, { color: theme.colors.textSecondary }]}>{faq.answer}</Text>
                  {index === 2 ? (
                    <Pressable onPress={() => router.push('/settings')} hitSlop={6}>
                      <Text style={[styles.faqLink, { color: theme.colors.primary }]}>
                        Review blocked users →
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {/* report entry */}
      <Pressable
        onPress={() => router.push('/reports')}
        style={({ pressed }) => [
          styles.reportCta,
          { backgroundColor: pressed ? theme.colors.primaryPressed : theme.colors.primary, opacity: pressed ? 1 : 1 },
        ]}
      >
        <Icon name="megaphone-outline" size={19} color="#FFFFFF" />
        <Text style={styles.reportCtaText}>Report a suspicious listing or student</Text>
        <Icon name="chevron-forward" size={17} color="#FFFFFF" />
      </Pressable>

      {/* ---- safe zones modal ---- */}
      {zonesOpen ? (
        <ModalSheet title="Safe meetup zones" kicker="Public, visible, well-travelled" onClose={() => setZonesOpen(false)}>
          <Text style={[styles.zoneIntro, { color: theme.colors.textSecondary }]}>
            Suggested public locations near{' '}
            <Text style={{ fontWeight: '700', color: theme.colors.text }}>
              {user?.college?.name ?? 'your campus'}
            </Text>
            . Confirm current access and hours before you go.
          </Text>
          {SAFE_ZONES.map((zone) => (
            <View key={zone.name} style={[styles.zone, { borderColor: theme.colors.border }]}>
              <View style={styles.zoneHead}>
                <Icon name="business-outline" size={17} color={theme.colors.primary} />
                <Text style={[styles.zoneName, { color: theme.colors.text }]}>{zone.name}</Text>
              </View>
              <Text style={[styles.zoneType, { color: theme.colors.textSecondary }]}>{zone.type}</Text>
              <Text style={[styles.zoneDetail, { color: theme.colors.textTertiary }]}>💡 {zone.lighting}</Text>
              <Text style={[styles.zoneDetail, { color: theme.colors.textTertiary }]}>🎥 {zone.cctv}</Text>
              <Text style={[styles.zoneDetail, { color: theme.colors.textTertiary }]}>🕒 {zone.hours}</Text>
            </View>
          ))}
        </ModalSheet>
      ) : null}

      {/* ---- urgent help modal ---- */}
      {urgentOpen ? (
        <ModalSheet
          title="Urgent help & campus security"
          kicker="If you feel unsafe, get help first"
          onClose={() => setUrgentOpen(false)}
        >
          <Text style={[styles.zoneIntro, { color: theme.colors.textSecondary }]}>
            For immediate danger in India, contact emergency services before filing an in-app
            report.
          </Text>
          <View style={{ gap: spacing.sm }}>
            <PhoneRow number="112" label="National emergency response" />
            <PhoneRow number="100" label="Police" />
            <PhoneRow number="108" label="Ambulance" />
            {user?.college ? (
              <View style={[styles.zone, { borderColor: theme.colors.border }]}>
                <View style={styles.zoneHead}>
                  <Icon name="school-outline" size={17} color={theme.colors.primary} />
                  <Text style={[styles.zoneName, { color: theme.colors.text }]}>
                    {user.college.name}
                  </Text>
                </View>
                <Text style={[styles.zoneDetail, { color: theme.colors.textTertiary }]}>
                  Use your campus’s official security contact from the college website or student
                  handbook.
                </Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => router.push('/reports')}
              style={[styles.emergencyReport, { backgroundColor: theme.colors.dangerSoft }]}
            >
              <Icon name="flag-outline" size={17} color={theme.colors.danger} />
              <Text style={[styles.emergencyReportText, { color: theme.colors.danger }]}>
                File an in-app safety report
              </Text>
            </Pressable>
          </View>
        </ModalSheet>
      ) : null}
    </ScrollView>
  );
}

function SectionHeading({
  index,
  title,
  body,
  right,
}: {
  index: string;
  title: string;
  body: string;
  right?: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHead}>
      <Text style={[styles.sectionIndex, { color: theme.colors.primary }]}>{index}</Text>
      <View style={styles.flex}>
        <Text style={[styles.sectionTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text style={[styles.sectionBody, { color: theme.colors.textSecondary }]}>{body}</Text>
      </View>
      {right ? (
        <View style={[styles.sectionRight, { backgroundColor: theme.colors.primarySoft }]}>
          <Text style={[styles.sectionRightText, { color: theme.colors.primary }]}>{right}</Text>
        </View>
      ) : null}
    </View>
  );
}

function ActionButton({
  icon,
  label,
  tone = 'default',
  onPress,
}: {
  icon: IconName;
  label: string;
  tone?: 'default' | 'danger';
  onPress: () => void;
}) {
  const theme = useTheme();
  const danger = tone === 'danger';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionBtn,
        {
          backgroundColor: danger
            ? pressed
              ? theme.colors.dangerPressed
              : theme.colors.danger
            : pressed
              ? theme.colors.primaryPressed
              : theme.colors.surface,
          borderColor: danger ? theme.colors.danger : theme.colors.border,
        },
      ]}
    >
      <Icon name={icon} size={20} color={danger ? '#FFFFFF' : theme.colors.primary} />
      <Text
        style={[
          styles.actionLabel,
          { color: danger ? '#FFFFFF' : theme.colors.text },
        ]}
        numberOfLines={2}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ModalSheet({
  kicker,
  title,
  onClose,
  children,
}: {
  kicker: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.overlay, zIndex: 50 }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: theme.colors.surfaceRaised, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <View style={[styles.grabber, { backgroundColor: theme.colors.borderStrong }]} />
        <View style={styles.sheetHead}>
          <View style={styles.flex}>
            <Text style={[styles.sheetKicker, { color: theme.colors.primary }]}>{kicker}</Text>
            <Text style={[styles.sheetTitle, { color: theme.colors.text }]}>{title}</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} style={[styles.sheetClose, { backgroundColor: theme.colors.surfaceSunken }]}>
            <Icon name="close" size={18} color={theme.colors.textSecondary} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

function PhoneRow({ number, label }: { number: string; label: string }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={() => Linking.openURL(`tel:${number}`)}
      style={({ pressed }) => [
        styles.phoneRow,
        { borderColor: theme.colors.border, backgroundColor: pressed ? theme.colors.surfaceSunken : theme.colors.surface },
      ]}
    >
      <View style={[styles.phoneIcon, { backgroundColor: theme.colors.dangerSoft }]}>
        <Icon name="call" size={16} color={theme.colors.danger} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.phoneLabel, { color: theme.colors.text }]}>{label}</Text>
        <Text style={[styles.phoneNumber, { color: theme.colors.textTertiary }]}>Tap to dial {number}</Text>
      </View>
      <Text style={[styles.phoneNumber, { color: theme.colors.danger, fontWeight: '800' }]}>{number}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { paddingHorizontal: spacing.gutter, gap: spacing.lg },
  campusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  campusDot: { width: 10, height: 10, borderRadius: 5 },
  campusLabel: { ...typography.micro, fontWeight: '700', fontSize: 10 },
  campusName: { ...typography.bodyStrong, fontWeight: '800', marginTop: 1 },
  sectionHead: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', marginTop: spacing.sm },
  sectionIndex: { ...typography.h3, fontWeight: '900', fontSize: 17 },
  sectionTitle: { ...typography.h3 },
  sectionBody: { ...typography.caption, fontSize: 13, marginTop: 3 },
  sectionRight: { paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 999 },
  sectionRightText: { ...typography.micro, fontWeight: '800' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actionBtn: {
    width: '48%',
    flexGrow: 1,
    minWidth: 150,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionLabel: { ...typography.caption, fontWeight: '700', flex: 1, fontSize: 13 },
  pillarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pillar: {
    width: '48%',
    flexGrow: 1,
    minWidth: 158,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  pillarTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pillarIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  recommended: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: 999 },
  recommendedText: { ...typography.micro, fontWeight: '800', fontSize: 9.5 },
  pillarTitle: { ...typography.label, fontWeight: '800', lineHeight: 18 },
  pillarBody: { ...typography.micro, fontWeight: '500', fontSize: 12, lineHeight: 17 },
  checklistCard: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.md },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkLabel: { ...typography.body, flex: 1, fontSize: 14.5 },
  readyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  readyText: { ...typography.label, fontWeight: '800' },
  faq: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  faqQ: { ...typography.bodyStrong, fontWeight: '700', flex: 1, fontSize: 14 },
  faqBody: { paddingHorizontal: spacing.md, paddingBottom: spacing.md, gap: spacing.sm },
  faqA: { ...typography.caption, fontSize: 13, lineHeight: 20 },
  faqLink: { ...typography.label, fontWeight: '800' },
  reportCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  reportCtaText: { ...typography.bodyStrong, color: '#FFFFFF', fontWeight: '800' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.md },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.md },
  sheetKicker: { ...typography.micro, fontWeight: '800', textTransform: 'uppercase', fontSize: 10 },
  sheetTitle: { ...typography.h2, marginTop: 2 },
  sheetClose: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  zoneIntro: { ...typography.caption, fontSize: 13.5, lineHeight: 20, marginBottom: spacing.md },
  zone: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: spacing.md, gap: 4, marginBottom: spacing.sm },
  zoneHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  zoneName: { ...typography.bodyStrong, fontWeight: '800' },
  zoneType: { ...typography.micro, fontWeight: '600' },
  zoneDetail: { ...typography.micro, fontWeight: '500', fontSize: 11.5 },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  phoneIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  phoneLabel: { ...typography.bodyStrong, fontWeight: '700' },
  phoneNumber: { ...typography.micro, fontWeight: '500' },
  emergencyReport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
  },
  emergencyReportText: { ...typography.bodyStrong, fontWeight: '800' },
});
