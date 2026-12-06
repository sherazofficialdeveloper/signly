import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  Platform,
} from 'react-native';
import { QRCodeView } from '../components/QRCodeView';
import { ApiService } from '../services/api';
import { ArrowLeftIcon, LogoutIcon, ThemeIcon } from '../components/Icons';
import { MobileHeader } from '../components/MobileHeader';
import { ThemeColors } from '../constants/theme';
import { SignReport } from '../types';
import { getRuleText, getDayText, getTimeText } from '../components/SignPlate';

interface SubmittedScreenProps {
  theme: ThemeColors;
  report: SignReport;
  onBack: () => void;
  onOpenPdf: (report: SignReport) => void;
  onViewReportsList: () => void;
  onStartNewReport: () => void;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

export const SubmittedScreen: React.FC<SubmittedScreenProps> = ({
  theme,
  report,
  onBack,
  onOpenPdf,
  onViewReportsList,
  onStartNewReport,
  onToggleTheme,
  onSignOut,
}) => {
  const [showJson, setShowJson] = useState(false);
  const [activeReport, setActiveReport] = useState<SignReport>(report);

  useEffect(() => {
    setActiveReport(report);
    if (!report.qrToken && report.ref) {
      ApiService.getReportByRef(report.ref).then(fetched => {
        if (fetched?.qrToken) {
          setActiveReport(prev => ({ ...prev, qrToken: fetched.qrToken }));
        }
      });
    }
  }, [report]);

  const qrPayload = ApiService.getReportQrUrl(activeReport);

  const backendRecordDisplay = {
    [report.ref]: {
      ...report,
      photos: (report.photos || []).map(
        (_, i) => `[photo ${i + 1}, ~35 KB]`
      ),
    },
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <MobileHeader
        sticky
        theme={theme}
        left="back"
        onBack={onBack}
        title={report.updated ? 'Report updated' : 'Report submitted'}
        onSignOut={onSignOut}
        onToggleTheme={onToggleTheme}
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
      >

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }]}>
        <Text style={[styles.refLabel, { color: theme.mute }]}>Reference no.</Text>
        <Text style={[styles.refText, { color: theme.ink }]}>{report.ref}</Text>

        <Text style={[styles.codeText, { color: theme.ink }]}>
          {report.signCode || report.code}
        </Text>

        <View style={styles.qrContainer}>
          <QRCodeView value={qrPayload} size={220} />
        </View>

        {report.photos && report.photos.length > 0 && (
          <View style={{ marginTop: 14, marginBottom: 12 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: theme.ink, marginBottom: 8 }}>
              Attached Photos ({report.photos.length})
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row' }}>
                {report.photos.map((photoUri, pIdx) => (
                  <Image
                    key={pIdx}
                    source={{ uri: photoUri }}
                    style={{
                      width: 72,
                      height: 72,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: theme.line,
                      backgroundColor: theme.bg,
                      marginRight: 8,
                    }}
                  />
                ))}
              </View>
            </ScrollView>
          </View>
        )}

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: theme.clay }]}
          activeOpacity={0.85}
          onPress={() => onOpenPdf(activeReport)}
        >
          <Text style={[styles.btnText, { color: theme.on }]}>Download QR code PDF</Text>
        </TouchableOpacity>

        {/* Collapsible Backend record */}
        <View style={[styles.collapsible, { borderColor: theme.line }]}>
          <TouchableOpacity
            style={styles.summaryBtn}
            onPress={() => setShowJson(prev => !prev)}
            activeOpacity={0.7}
          >
            <Text style={[styles.summaryText, { color: theme.mute }]}>
              {showJson ? '▼ Hide' : '▶ Show'} Backend record (JSON, keyed by reference no.)
            </Text>
          </TouchableOpacity>

          {showJson && (
            <View style={[styles.jsonBox, { backgroundColor: theme.bg, borderColor: theme.line }]}>
              <Text style={[styles.jsonText, { color: theme.ink }]}>
                {JSON.stringify(backendRecordDisplay, null, 2)}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Navigation Buttons */}
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: theme.clay }]}
        activeOpacity={0.85}
        onPress={onViewReportsList}
      >
        <Text style={[styles.btnText, { color: theme.on }]}>View submitted reports</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.btn, styles.btnOutline, { borderColor: theme.line }]}
        activeOpacity={0.85}
        onPress={onStartNewReport}
      >
        <Text style={[styles.btnText, { color: theme.ink }]}>Start new report</Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={onSignOut} style={styles.signOutBtn}>
        <Text style={[styles.signOutText, { color: theme.clayDark }]}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 48,
    maxWidth: 430,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    marginBottom: 14,
  },
  headerTitle: {
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 20,
    fontWeight: 'bold',
  },
  ico: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  refLabel: {
    fontSize: 13,
    marginBottom: 2,
  },
  refText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: 1,
    marginBottom: 12,
  },
  qrContainer: {
    padding: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    marginVertical: 8,
  },
  btn: {
    width: '100%',
    minHeight: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '600',
  },
  collapsible: {
    width: '100%',
    marginTop: 16,
  },
  summaryBtn: {
    paddingVertical: 6,
  },
  summaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  jsonBox: {
    marginTop: 6,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  jsonText: {
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 16,
  },
  signOutBtn: {
    marginTop: 16,
    padding: 8,
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
