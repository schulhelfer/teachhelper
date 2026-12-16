import { createMessageApi } from '../../shared/messages.js';
import { applyFeedbackDialog } from '../../shared/feedback-dialog.js';
import {
  assertFileSizeAtMost,
  assertJsonNestingAtMost,
  FILE_LIMITS,
} from '../../shared/file-guards.js';
import { findNextCourseGradeSeat } from './grade-picker-navigation.js';
import {
  COURSE_SEATPLAN_ROOM_MAX_LENGTH,
  resolveCourseSeatPlan,
} from '../../shared/school-data/seatplan-transfer.js';

        (function () {
          const appShellTemplate = document.getElementById('app-shell');
          const instantiateApp = () => {
            if (!appShellTemplate) {
              return null;
            }
            const fragment = appShellTemplate.content.cloneNode(true);
            appShellTemplate.replaceWith(fragment);
            return document.getElementById('app');
          };
          const appEl = instantiateApp();
          if (!appEl) {
            return;
          }
          appEl.hidden = false;
          const TUTORIAL_DEMO_MODE = new URLSearchParams(window.location.search)
            .get('tutorial-demo') === 'seatplan';
          appEl.dataset.tutorialDemo = TUTORIAL_DEMO_MODE ? '1' : '0';
          const els = {
            file: document.getElementById('csv'),
            gradeRosterImportTrigger: document.getElementById('grade-roster-import-trigger'),
            gradeRosterImportMenu: document.getElementById('grade-roster-import-menu'),
            gradeRosterPills: document.getElementById('grade-roster-pills'),
            courseRosterResetButton: document.getElementById('course-roster-reset-button'),
            appVersion: document.getElementById('app-version'),
            random: document.getElementById('random'),
            suggest: document.getElementById('suggest'),
            resetLearners: document.getElementById('reset-learners'),
            resetRaster: document.getElementById('reset-raster'),
            flipPerspective: document.getElementById('toggle-perspective'),
            adjustGrid: document.getElementById('adjust-grid'),
            gridDialog: document.getElementById('grid-dialog'),
            gridDialogForm: document.getElementById('grid-dialog-form'),
            gridDialogRows: document.getElementById('grid-dialog-rows'),
            gridDialogCols: document.getElementById('grid-dialog-cols'),
            gridDialogPreview: document.getElementById('grid-dialog-preview'),
            gridDialogEdgeButtons: document.querySelectorAll('#grid-dialog [data-grid-edge]'),
            gridDialogCancel: document.getElementById('grid-dialog-cancel'),
            gridDialogMinimum: document.getElementById('grid-dialog-minimum'),
            exportPlan: document.getElementById('export-plan'),
            courseSeatplans: document.getElementById('course-seatplans'),
            courseSeatplansList: document.getElementById('course-seatplans-list'),
            courseSaveDialog: document.getElementById('course-save-dialog'),
            courseSaveDialogFile: document.getElementById('course-save-dialog-file'),
            courseSaveDialogGrades: document.getElementById('course-save-dialog-grades'),
            courseSaveDialogCancel: document.getElementById('course-save-dialog-cancel'),
            courseSeatplanConfirmDialog: document.getElementById('course-seatplan-confirm-dialog'),
            courseSeatplanConfirmMessage: document.getElementById('course-seatplan-confirm-message'),
            courseSeatplanConfirmCancel: document.getElementById('course-seatplan-confirm-cancel'),
            courseSeatplanConfirmAccept: document.getElementById('course-seatplan-confirm-accept'),
            courseSeatplanSettingsDialog: document.getElementById('course-seatplan-settings-dialog'),
            courseSeatplanSettingsForm: document.getElementById('course-seatplan-settings-form'),
            courseSeatplanSettingsCancel: document.getElementById('course-seatplan-settings-cancel'),
            courseSeatplanRoom: document.getElementById('course-seatplan-room'),
            courseSeatplanSlots: document.getElementById('course-seatplan-slots'),
            exportFileNameDialog: document.getElementById('export-file-name-dialog'),
            exportFileNameDialogInput: document.getElementById('export-file-name-dialog-input'),
            exportFileNameDialogCancel: document.getElementById('export-file-name-dialog-cancel'),
            exportFileNameDialogConfirm: document.getElementById('export-file-name-dialog-confirm'),
            courseSwitchDialog: document.getElementById('course-switch-dialog'),
            courseSwitchDialogSave: document.getElementById('course-switch-dialog-save'),
            courseSwitchDialogDiscard: document.getElementById('course-switch-dialog-discard'),
            courseSwitchDialogCancel: document.getElementById('course-switch-dialog-cancel'),
            courseRosterActionDialog: document.getElementById('course-roster-action-dialog'),
            courseRosterActionDialogCancel: document.getElementById('course-roster-action-dialog-cancel'),
            courseRosterActionCurrent: document.getElementById('course-roster-action-current'),
            courseRosterActionTarget: document.getElementById('course-roster-action-target'),
            courseRosterActionUnsaved: document.getElementById('course-roster-action-unsaved'),
            courseRosterActionAdopt: document.getElementById('course-roster-action-adopt'),
            courseRosterActionSwitch: document.getElementById('course-roster-action-switch'),
            courseRosterResetDialog: document.getElementById('course-roster-reset-dialog'),
            courseRosterResetDialogConfirm: document.getElementById('course-roster-reset-dialog-confirm'),
            courseRosterResetDialogAbort: document.getElementById('course-roster-reset-dialog-abort'),
            courseRosterResetGradeWarning: document.getElementById('course-roster-reset-grade-warning'),
            courseGradeCompleteDialog: document.getElementById('course-grade-complete-dialog'),
            courseGradeCompleteSave: document.getElementById('course-grade-complete-save'),
            courseGradeCompleteCancel: document.getElementById('course-grade-complete-cancel'),
            courseGradeDeleteDialog: document.getElementById('course-grade-delete-dialog'),
            courseGradeDeleteDialogMessage: document.getElementById('course-grade-delete-dialog-message'),
            courseGradeDeleteDialogConfirm: document.getElementById('course-grade-delete-dialog-confirm'),
            courseGradeDeleteDialogCancel: document.getElementById('course-grade-delete-dialog-cancel'),
            courseGradePicker: document.getElementById('course-grade-picker'),
            courseGradeOverlay: document.getElementById('course-grade-overlay'),
            courseGradeEntryModeButton: document.getElementById('course-grade-entry-mode-button'),
            courseGradeEntryModeLabel: document.querySelector('.course-grade-bar-mode-label'),
            courseGradeProgress: document.getElementById('course-grade-progress'),
            courseGradeRoom: document.getElementById('course-grade-room'),
            courseGradeOverlayReset: document.getElementById('course-grade-overlay-reset'),
            courseGradeOverlaySave: document.getElementById('course-grade-overlay-save'),
            courseGradeEntryModeDialog: document.getElementById('course-grade-entry-mode-dialog'),
            courseGradeEntryModeOptions: document.getElementById('course-grade-entry-mode-options'),
            courseGradeEntryModeUnsaved: document.getElementById('course-grade-entry-mode-unsaved'),
            courseGradeEntryModeCancel: document.getElementById('course-grade-entry-mode-cancel'),
            courseGradeEntryModeDiscard: document.getElementById('course-grade-entry-mode-discard'),
            courseGradeEntryModeSave: document.getElementById('course-grade-entry-mode-save'),
            courseGradeEntryModeApply: document.getElementById('course-grade-entry-mode-apply'),
            importPlan: document.getElementById('import-plan'),
            importPlanFile: document.getElementById('import-plan-file'),
            unseated: document.getElementById('unseated'),
            grid: document.getElementById('grid'),
            gridWrap: document.querySelector('.grid-wrap'),
            teacherCard: document.getElementById('teacher-card'),
            sidePanel: document.querySelector('.side'),
            sidebarScore: document.getElementById('sidebar-score'),
            tutorialButton: document.getElementById('tutorial-button'),
            printPreviewDialog: document.getElementById('print-preview-dialog'),
            printPreviewTitle: document.getElementById('print-preview-plan-title'),
            printPreviewGrid: document.getElementById('print-preview-grid'),
            printPreviewConfirm: document.getElementById('print-preview-confirm'),
            printOutput: document.getElementById('seatplan-print-output'),
            printOutputTitle: document.getElementById('print-output-title'),
            printOutputGrid: document.getElementById('print-output-grid'),
            patternPi: document.getElementById('pattern-pi'),
            patternE: document.getElementById('pattern-e'),
            patternBars3: document.getElementById('pattern-bars-3'),
            patternBars4: document.getElementById('pattern-bars-4'),
            patternBars3Gang: document.getElementById('pattern-bars-3-gang'),
            patternBars4Gang: document.getElementById('pattern-bars-4-gang'),
            csvDropZone: document.getElementById('csv-drop-zone'),
            csvStatus: document.getElementById('csv-status'),
            seatPreferences: document.getElementById('seat-preferences'),
            printPlan: document.getElementById('print-plan'),
            suggestProgress: document.getElementById('suggest-progress'),
            suggestProgressFill: document.getElementById('suggest-progress-fill'),
            suggestProgressLabel: document.getElementById('suggest-progress-label'),
            preferencesDialog: document.getElementById('preferences-dialog'),
            preferencesForm: document.getElementById('preferences-form'),
            preferencesTableBody: document.getElementById('preferences-tbody'),
            preferencesGuessGender: document.getElementById('preferences-guess-gender'),
            preferencesResetAll: document.getElementById('preferences-reset-all'),
            preferencesResetGender: document.getElementById('preferences-reset-gender'),
            preferencesGenderMixing: document.getElementById('preferences-gender-mixing'),
            preferencesGenderMixingOutput: document.getElementById('preferences-gender-mixing-output'),
            preferencesGuessHint: document.getElementById('preferences-guess-hint'),
            preferencesCancel: document.getElementById('preferences-cancel'),
            preferenceConflictsDialog: document.getElementById('preference-conflicts-dialog'),
            preferenceConflictsTableBody: document.getElementById('preference-conflicts-tbody'),
            preferenceConflictsDialogClose: document.getElementById('preference-conflicts-dialog-close'),
            criteriaDialog: document.getElementById('criteria-dialog'),
            criteriaDialogClose: document.getElementById('criteria-dialog-close'),
            criteriaStudent: document.getElementById('criteria-student'),
            criteriaList: document.getElementById('criteria-list'),
            summaryDialog: document.getElementById('summary-dialog'),
            toggleSeatScores: document.getElementById('toggle-seat-scores'),
            summaryDialogClose: document.getElementById('summary-dialog-close'),
            summaryTableHead: document.getElementById('summary-table-head'),
            summaryTableBody: document.getElementById('summary-table-body'),
            summaryEmpty: document.getElementById('summary-empty'),
            templateLink: document.getElementById('template-link'),
          };
          import('../../shared/tutorial-entry-hint.js').then(({ installTutorialEntryHint }) => {
            installTutorialEntryHint(els.tutorialButton, 'seatplan', 'Sitzplan');
          });
          if (els.gridDialog && !els.gridDialog.hasAttribute('tabindex')) {
            els.gridDialog.setAttribute('tabindex', '-1');
          }
          if (els.preferencesDialog && !els.preferencesDialog.hasAttribute('tabindex')) {
            els.preferencesDialog.setAttribute('tabindex', '-1');
          }
          if (els.preferenceConflictsDialog && !els.preferenceConflictsDialog.hasAttribute('tabindex')) {
            els.preferenceConflictsDialog.setAttribute('tabindex', '-1');
          }
          if (els.criteriaDialog && !els.criteriaDialog.hasAttribute('tabindex')) {
            els.criteriaDialog.setAttribute('tabindex', '-1');
          }
          if (els.summaryDialog && !els.summaryDialog.hasAttribute('tabindex')) {
            els.summaryDialog.setAttribute('tabindex', '-1');
          }
          if (els.courseSaveDialog && !els.courseSaveDialog.hasAttribute('tabindex')) {
            els.courseSaveDialog.setAttribute('tabindex', '-1');
          }
          if (els.courseSwitchDialog && !els.courseSwitchDialog.hasAttribute('tabindex')) {
            els.courseSwitchDialog.setAttribute('tabindex', '-1');
          }
          if (els.courseRosterActionDialog && !els.courseRosterActionDialog.hasAttribute('tabindex')) {
            els.courseRosterActionDialog.setAttribute('tabindex', '-1');
          }
          if (els.courseRosterResetDialog && !els.courseRosterResetDialog.hasAttribute('tabindex')) {
            els.courseRosterResetDialog.setAttribute('tabindex', '-1');
          }
          if (els.courseGradeCompleteDialog && !els.courseGradeCompleteDialog.hasAttribute('tabindex')) {
            els.courseGradeCompleteDialog.setAttribute('tabindex', '-1');
          }
          const blockBrowserContextMenu = (event) => {
            event.preventDefault();
          };
          const blockSecondaryPointerDefault = (event) => {
            if (event.button === 2) {
              event.preventDefault();
            }
          };
          const contextMenuBlockerOptions = { capture: true, passive: false };
          [window, document].forEach((target) => {
            target.addEventListener('contextmenu', blockBrowserContextMenu, contextMenuBlockerOptions);
            target.addEventListener('mousedown', blockSecondaryPointerDefault, contextMenuBlockerOptions);
            target.addEventListener('pointerdown', blockSecondaryPointerDefault, contextMenuBlockerOptions);
            target.addEventListener('auxclick', blockSecondaryPointerDefault, contextMenuBlockerOptions);
          });
          if (els.sidebarScore) {
            els.sidebarScore.setAttribute('role', 'button');
            if (!els.sidebarScore.hasAttribute('tabindex')) {
              els.sidebarScore.setAttribute('tabindex', '0');
            }
            els.sidebarScore.addEventListener('click', () => openSummaryDialog());
            els.sidebarScore.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openSummaryDialog();
              }
            });
          }
          const notifyParentTutorialStartRequest = () => {
            if (typeof window === 'undefined' || !window.parent || window.parent === window) {
              return;
            }
            try {
              window.parent.postMessage({
                type: 'classroom:help-entry-request',
                detail: {
                  source: 'iframe',
                  module: 'seatplan',
                },
              }, window.location.origin);
            } catch (_error) {
              
            }
          };
          els.tutorialButton?.addEventListener('click', notifyParentTutorialStartRequest);
          const TEMPLATE_CSV_NAME = 'Namensliste Vorlage.csv';
          const TEMPLATE_CSV_CONTENT = [';Nachname;Vorname', ';Wurst;Hans'].join('\n');
          const { male: MALE_GIVEN_NAMES, female: FEMALE_GIVEN_NAMES } = globalThis.SEATPLAN_GENDER_GIVEN_NAMES;
          const GENDER_GUESS_BY_NAME = (() => {
            const maleSet = new Set();
            const femaleSet = new Set();
            MALE_GIVEN_NAMES.forEach(name => {
              const key = normalizeNameForGenderGuess(name);
              if (key) maleSet.add(key);
            });
            FEMALE_GIVEN_NAMES.forEach(name => {
              const key = normalizeNameForGenderGuess(name);
              if (key) femaleSet.add(key);
            });
            const map = new Map();
            maleSet.forEach(name => {
              if (!femaleSet.has(name)) map.set(name, 'm');
            });
            femaleSet.forEach(name => {
              if (!maleSet.has(name)) map.set(name, 'w');
            });
            return map;
          })();
          const isIOSDevice = (() => {
            if (typeof navigator === 'undefined') {
              return false;
            }
            const nav = navigator;
            const ua = typeof nav.userAgent === 'string' ? nav.userAgent : '';
            const platform = typeof nav.platform === 'string' ? nav.platform : '';
            const touchPoints = typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
            if (/\b(iPad|iPhone|iPod)\b/i.test(ua) || /\b(iPad|iPhone|iPod)\b/i.test(platform)) {
              return true;
            }
            return /\bMac\b/i.test(platform) && touchPoints > 1;
          })();
          const MESSAGE_VARIANTS = {
            info: { icon: 'ℹ️', className: 'message-info' },
            warn: { icon: '⚠️', className: 'message-warn' },
            error: { icon: '✖️', className: 'message-error' },
            success: { icon: '✔️', className: 'message-success' },
          };
          const queuedMessages = [];
          const { showMessage: showSharedToast } = createMessageApi(document);

          function ensureMessageHost() {
            let host = document.getElementById('message-stack');
            if (!host) {
              host = document.createElement('div');
              host.id = 'message-stack';
              host.className = 'message-stack';
              host.setAttribute('aria-live', 'polite');
              host.setAttribute('aria-atomic', 'true');
              document.body.appendChild(host);
            }
            return host;
          }
          function removeMessage(node) {
            const host = ensureMessageHost();
            if (node) {
              if (node.open && typeof node.close === 'function') node.close();
              node.remove();
            }
            if (!host.hasChildNodes()) {
              if (queuedMessages.length > 0) {
                const next = queuedMessages.shift();
                showMessage(next.text, next.variant, next.options);
                return;
              }
              host.classList.remove('active');
            }
          }
          function showMessage(text, variant = 'info', options = {}) {
            if (!text) return;
            const presentation = options.presentation || (variant === 'success' ? 'toast' : 'modal');
            if (presentation === 'toast') {
              return showSharedToast(text, variant, options);
            }
            const host = ensureMessageHost();
            const shouldEnqueue = !!options.enqueue;
            const messageOptions = { ...options };
            delete messageOptions.enqueue;
            if (shouldEnqueue && host.hasChildNodes()) {
              queuedMessages.push({ text, variant, options: messageOptions });
              return null;
            }
            if (!shouldEnqueue) {
              queuedMessages.length = 0;
            }
            host.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
            host.textContent = '';
            const config = MESSAGE_VARIANTS[variant] || MESSAGE_VARIANTS.info;
            const isFeedback = variant === 'warn' || variant === 'error';
            const node = document.createElement(isFeedback ? 'dialog' : 'div');
            node.className = `message ${config.className || ''}`.trim();
            node.setAttribute('role', 'alertdialog');
            const icon = document.createElement('div');
            icon.className = 'message-icon';
            icon.textContent = config.icon || 'ℹ️';
            const body = document.createElement('div');
            body.className = 'message-body';
            body.textContent = text;
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'message-close';
            closeBtn.textContent = messageOptions.buttonLabel || 'OK';
            closeBtn.addEventListener('click', () => removeMessage(node));
            node.appendChild(icon);
            node.appendChild(body);
            node.appendChild(closeBtn);
            applyFeedbackDialog({ dialog: node, body, actions: [closeBtn], variant, icon });
            host.appendChild(node);
            host.classList.add('active');
            if (isFeedback) {
              node.addEventListener('cancel', (event) => {
                event.preventDefault();
                removeMessage(node);
              });
              if (typeof node.showModal === 'function') node.showModal();
              else node.setAttribute('open', '');
            }
            closeBtn.focus({ preventScroll: true });
            setTimeout(() => node.classList.add('show'), 0);
            return node;
          }

          const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
          let suggestProgressTimer = null;
          let suggestProgressHideTimeoutId = null;
          let suggestProgressFadeAnims = null;

          function cancelSuggestProgressFadeAnimations() {
            if (!suggestProgressFadeAnims) return;
            try {
              suggestProgressFadeAnims.forEach(anim => {
                try { anim.cancel(); } catch { }
              });
            } finally {
              suggestProgressFadeAnims = null;
            }
          }

          function clearSuggestProgressTimer() {
            if (suggestProgressHideTimeoutId) {
              clearTimeout(suggestProgressHideTimeoutId);
              suggestProgressHideTimeoutId = null;
            }
            if (!suggestProgressTimer) return;
            if (typeof cancelAnimationFrame === 'function' && suggestProgressTimer.rafId) {
              cancelAnimationFrame(suggestProgressTimer.rafId);
            }
            if (suggestProgressTimer.intervalId) {
              clearInterval(suggestProgressTimer.intervalId);
            }
            suggestProgressTimer = null;
          }

          function startTimedSuggestProgress(totalMs, text, startOverrideTs = null) {
            clearSuggestProgressTimer();
            startSuggestProgress(text);
            const durationMs = Math.max(1, Math.floor(totalMs || 0));
            const fill = els.suggestProgressFill;
            if (!fill) return;
            const startTs = Number.isFinite(startOverrideTs) ? startOverrideTs : nowMs();
            const elapsedMs = Math.max(0, nowMs() - startTs);
            suggestProgressTimer = { startTs, durationMs, lastUpdateTs: 0, rafId: 0, intervalId: 0 };

            const frac = Math.max(0, Math.min(1, elapsedMs / durationMs));
            fill.style.animation = 'none';
            fill.style.transition = 'none';
            fill.style.transform = `scaleX(${frac})`;
            void fill.offsetWidth;
            const remainingMs = Math.max(0, durationMs - elapsedMs);
            if (remainingMs <= 0) {
              fill.style.transition = '';
              fill.style.transform = 'scaleX(1)';
              return;
            }
            const run = () => {
              fill.style.transition = `transform ${Math.ceil(remainingMs)}ms linear`;
              fill.style.transform = 'scaleX(1)';
            };
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(run);
            } else {
              setTimeout(run, 0);
            }
          }

          function startSuggestProgress(text) {
            if (!els.suggestProgress || !els.suggestProgressFill || !els.suggestProgressLabel) return;
            clearSuggestProgressTimer();
            cancelSuggestProgressFadeAnimations();
            els.suggestProgress.classList.add('active');
            els.suggestProgress.classList.remove('fade-out');
            els.suggestProgress.style.animation = '';
            els.suggestProgress.style.opacity = '';
            els.suggestProgressFill.style.animation = 'none';
            els.suggestProgressFill.style.transition = '';
            els.suggestProgressFill.style.transform = 'scaleX(0)';
            const inner = els.suggestProgress.querySelector('.progress-inner');
            if (inner) {
              inner.style.opacity = '';
              inner.style.transform = '';
            }
            els.suggestProgressLabel.textContent = text || 'Starte...';
          }

          function fadeOutSuggestProgress() {
            if (!els.suggestProgress || !els.suggestProgressLabel) return;
            cancelSuggestProgressFadeAnimations();
            const timerSnapshot = suggestProgressTimer
              ? { startTs: suggestProgressTimer.startTs, durationMs: suggestProgressTimer.durationMs }
              : null;
            const now = nowMs();
            const remainingToFullMs = timerSnapshot
              ? Math.max(0, (timerSnapshot.startTs + timerSnapshot.durationMs) - now)
              : 0;
            const fill = els.suggestProgressFill;
            let delayBeforeFadeMs = 0;
            if (fill && timerSnapshot && timerSnapshot.durationMs > 0) {
              const frac = Math.max(0, Math.min(1, (now - timerSnapshot.startTs) / timerSnapshot.durationMs));
              const toFullMs = remainingToFullMs > 20 ? Math.min(260, Math.max(120, remainingToFullMs)) : 0;
              fill.style.animation = 'none';
              fill.style.transition = 'none';
              fill.style.transform = `scaleX(${frac})`;
              void fill.offsetWidth;
              if (toFullMs > 0) {
                fill.style.transition = `transform ${toFullMs}ms linear`;
                fill.style.transform = 'scaleX(1)';
                delayBeforeFadeMs = toFullMs;
              } else {
                fill.style.transition = '';
                fill.style.transform = 'scaleX(1)';
              }
            }
            clearSuggestProgressTimer();
            const FADE_MS = 1450;
            const triggerFade = () => {
              if (!els.suggestProgress) return;
              const overlay = els.suggestProgress;
              const inner = overlay.querySelector('.progress-inner');
              overlay.classList.add('fade-out');

              const hasWAAPI = typeof overlay.animate === 'function';
              if (hasWAAPI) {
                const easing = 'cubic-bezier(0.22, 1, 0.36, 1)';
                const overlayAnim = overlay.animate(
                  [{ opacity: 1 }, { opacity: 0 }],
                  { duration: FADE_MS, easing, fill: 'forwards' }
                );
                const anims = [overlayAnim];
                if (inner && typeof inner.animate === 'function') {
                  const innerAnim = inner.animate(
                    [
                      { opacity: 1, transform: 'translateY(0) scale(1)' },
                      { opacity: 0, transform: 'translateY(12px) scale(0.985)' }
                    ],
                    { duration: FADE_MS, easing, fill: 'forwards' }
                  );
                  anims.push(innerAnim);
                }
                suggestProgressFadeAnims = anims;
              } else {
                overlay.style.opacity = '1';
                if (inner) {
                  inner.style.opacity = '1';
                  inner.style.transform = 'translateY(0) scale(1)';
                }
                void overlay.offsetWidth;
                overlay.style.transition = `opacity ${FADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
                overlay.style.opacity = '0';
                if (inner) {
                  inner.style.transition = `opacity ${FADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${FADE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`;
                  inner.style.opacity = '0';
                  inner.style.transform = 'translateY(12px) scale(0.985)';
                }
              }
              suggestProgressHideTimeoutId = setTimeout(() => {
                if (!els.suggestProgress) return;
                els.suggestProgress.classList.remove('active');
                els.suggestProgress.classList.remove('fade-out');
                els.suggestProgress.style.opacity = '';
                const inner2 = els.suggestProgress.querySelector('.progress-inner');
                if (inner2) {
                  inner2.style.opacity = '';
                  inner2.style.transform = '';
                  inner2.style.transition = '';
                }
                els.suggestProgress.style.transition = '';
                suggestProgressHideTimeoutId = null;
              }, FADE_MS + 60);
            };
            if (delayBeforeFadeMs > 0) {
              suggestProgressHideTimeoutId = setTimeout(() => {
                suggestProgressHideTimeoutId = null;
                triggerFade();
              }, delayBeforeFadeMs);
            } else {
              triggerFade();
            }
          }

          function stripJsonWarning(text) {
            if (typeof text !== 'string') return '';
            return text.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '').trimStart();
          }

          const state = {
            students: [],
            showGradeStudentPortraits: false,
            performanceFlairCount: 4,
            seats: {},
            gridRows: 10,
            gridCols: 10,
            activeSeats: new Set(),
            dragSourceSeat: null,
            dragSourceTable: null,
            dragPayloadType: null,
            headers: [],
            delim: ',',
            perspectiveFlipped: false,
            csvName: '',
            lastDirectoryHandle: null,
            conditions: {
              teacherDistances: {},
              genderAlternation: false,
              genderMode: 'egal',
              genderMixWeight: 3,
            },
            lastActionWasPlanSave: true,
            mergedPairs: new Set(),
            mergeMode: 'allow',
            mergeSymbolsHidden: false,
            mergeToggleValue: 'zulässig',
            seatScoresHidden: false,
            justMergedPairs: new Set(),
            selectedStudentId: null,
            seatDiagnosticsBySeat: new Map(),
            seatDiagnosticsByStudent: new Map(),
            optimalScore: null,
            optimalScoreStale: true,
            optimalScorePending: false,
            optimalScoreVersion: 0,
            courseContext: null,
            courseSeatPlans: [],
            selectedCourseSeatPlanId: '',
            courseSeatplanBaseline: '',
            pendingCourseSwitchCourseId: 0,
            pendingCourseSaveRequestId: '',
            pendingCourseSaveRequest: null,
            pendingCourseGradeConfigRequestId: '',
            pendingCourseGradeConfigRequest: null,
            pendingCourseGradeSaveRequestId: '',
            pendingCourseGradeSaveRequest: null,
            pendingCourseGradeStudentId: '',
            courseGradeConfig: null,
            courseGradeDraft: null,
            courseGradeEntries: {},
            courseGradeOriginalEntries: {},
            courseGradeDeletedStudentIds: new Set(),
            courseGradePickerStudentId: '',
            courseGradeCompletionPromptShown: false,
            courseGradeCompletionPromptArmed: false,
            courseGradeHandledStudentIds: new Set(),
            courseGradeSkippedStudentIds: new Set(),
            courseGradeClearedStudentIds: new Set(),
            courseGradeVisitedInputStack: [],
            courseGradeEntryMode: 'grade',
            courseGradeOccurrenceCategoryId: null,
            courseGradeCheckedEntries: {},
            courseGradeOriginalCheckedEntries: {},
            courseGradeOccurrenceCategories: [],
            pendingCourseGradeModeSwitch: null,
          };
          let gridDialogDraft = null;
          const STUDENTS_UPDATED_EVENT = 'classroom:students-updated';
          const SEATPLAN_SHELL_LAYOUT_EVENT = 'classroom:seatplan-shell-layout';
          const SEATPLAN_COURSE_CONTEXT_EVENT = 'classroom:seatplan-course-context';
          const SEATPLAN_COURSE_SAVE_REQUEST_EVENT = 'classroom:seatplan-course-save-request';
          const SEATPLAN_COURSE_GRADE_CONFIG_REQUEST_EVENT = 'classroom:seatplan-course-grade-config-request';
          const SEATPLAN_COURSE_GRADE_SAVE_REQUEST_EVENT = 'classroom:seatplan-course-grade-save-request';
          const GRADES_COURSE_SEATPLAN_SAVE_RESULT_EVENT = 'classroom:grades-course-seatplan-save-result';
          const GRADES_COURSE_GRADE_CONFIG_RESULT_EVENT = 'classroom:grades-course-grade-config-result';
          const GRADES_COURSE_GRADE_SAVE_RESULT_EVENT = 'classroom:grades-course-grade-save-result';
          const GRADES_GRADE_ROSTER_COURSES_RESULT_EVENT = 'classroom:grades-grade-roster-courses-result';
          const GRADES_GRADE_ROSTER_IMPORT_RESULT_EVENT = 'classroom:grades-grade-roster-import-result';
          const SEATPLAN_GRADE_ROSTER_COURSES_REQUEST_EVENT = 'classroom:seatplan-grade-roster-courses-request';
          const SEATPLAN_GRADE_ROSTER_COURSES_OUTDATED_EVENT = 'classroom:seatplan-grade-roster-courses-outdated';
          const SEATPLAN_GRADE_ROSTER_IMPORT_REQUEST_EVENT = 'classroom:seatplan-grade-roster-import-request';
          const SEATPLAN_CHROME_REQUEST_EVENT = 'classroom:seatplan-chrome-request';
          const COURSE_GRADE_EMPTY_PLACEHOLDER = '—';
          const MODULE_CONTEXT_MENU_DISMISS_EVENT = 'classroom:module-context-menu-dismiss';
          const COURSE_GRADE_DISPLAY_POINTS = 'points15';
          const COURSE_GRADE_DISPLAY_SCHOOL = 'school';
          const COURSE_GRADE_SCHOOL_LABELS = ['6', '5-', '5', '5+', '4-', '4', '4+', '3-', '3', '3+', '2-', '2', '2+', '1-', '1', '1+'];
          const COURSE_GRADE_ENTRY_MODE_GRADE = 'grade';
          const COURSE_GRADE_ENTRY_MODE_OCCURRENCE = 'occurrence';
          const COURSE_GRADE_INITIAL_PICKER_RETRY_LIMIT = 90;
          const STUDENTS_SYNC_SOURCE = 'seatplan';
          const TRUSTED_PARENT_ORIGIN = (window.origin === 'null' || window.location.origin === 'null')
            ? new URL(import.meta.url).origin
            : window.location.origin;
          const MODULE_FRAME_NONCE = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('moduleFrameNonce') || '';
          const PARENT_MESSAGE_TARGET = (window.origin === 'null' || window.location.origin === 'null') ? '*' : TRUSTED_PARENT_ORIGIN;
          const EXPECTED_PARENT_ORIGIN = MODULE_FRAME_NONCE ? '' : TRUSTED_PARENT_ORIGIN;
          const withModuleFrameNonce = (message) => (
            MODULE_FRAME_NONCE ? { ...message, frameNonce: MODULE_FRAME_NONCE } : message
          );
          const TUTORIAL_TARGET_RECT_REQUEST_EVENT = 'classroom:tutorial-target-rect-request';
          const TUTORIAL_TARGET_RECT_RESPONSE_EVENT = 'classroom:tutorial-target-rect-response';
          const ALLOWED_PARENT_MESSAGE_TYPES = new Set([
            TUTORIAL_TARGET_RECT_REQUEST_EVENT,
            SEATPLAN_SHELL_LAYOUT_EVENT,
            STUDENTS_UPDATED_EVENT,
            SEATPLAN_COURSE_CONTEXT_EVENT,
            GRADES_COURSE_SEATPLAN_SAVE_RESULT_EVENT,
            GRADES_COURSE_GRADE_CONFIG_RESULT_EVENT,
            GRADES_COURSE_GRADE_SAVE_RESULT_EVENT,
            GRADES_GRADE_ROSTER_COURSES_RESULT_EVENT,
            SEATPLAN_GRADE_ROSTER_COURSES_OUTDATED_EVENT,
            GRADES_GRADE_ROSTER_IMPORT_RESULT_EVENT,
            MODULE_CONTEXT_MENU_DISMISS_EVENT,
          ]);
          let lastStudentsSyncTimestamp = 0;
          let pendingGradeRosterCoursesRequestId = '';
          let pendingGradeRosterImportRequestId = '';
          let pendingCourseRosterRefresh = null;
          let courseRosterOutdated = false;
          let gradeRosterCourses = [];
          let gradeRosterCoursesState = 'idle';
          let gradeRosterCoursesOutdated = false;
          let gradeRosterHasAvailableCourses = true;
          let gradeRosterSelectedCourseId = 0;
          let gradeRosterSelectedCourseName = '';
          let courseGradePickerPositionFrame = 0;
          let courseGradePickerPositionSequence = 0;
          let seatplanTabWasActive = false;
          let preserveCourseGradeModeOnSeatplanActivation = false;
          const PREFERENCE_SLOT_COUNT = 3;
          const GENDER_MODE_FORCED = 'zwingend';
          const GENDER_MODE_IGNORE = 'egal';
          const GENDER_MODE_MIXED = 'durchmischt';
          const DEFAULT_GENDER_MODE = GENDER_MODE_IGNORE;
          const DEFAULT_GENDER_MIX_WEIGHT = 3;
          const GENDER_MIX_WEIGHT_FACTORS = [0.5, 0.75, 1, 1.5, 2];
          const ALONE_NEIGHBOR_PENALTY = 0.6;
          const BUDDY_ADJACENT_BONUS_ONE_WAY = 0.4;
          const BUDDY_DISTANCE_BASE_BONUS_ONE_WAY = 0.35;
          const MAX_GRID_SIZE = 20;
          const TOUCH_DRAG_DELAY_MS = 90;
          const TOUCH_DRAG_CANCEL_DISTANCE = 10;
          const touchPoints = typeof navigator !== 'undefined' ? (navigator.maxTouchPoints || 0) : 0;
          const supportsTouchDrag = typeof window !== 'undefined'
            && (('ontouchstart' in window) || touchPoints > 0);
          let touchDragState = null;
          let mergedTableDragClickSuppressedUntil = 0;
          const MIN_VISIBLE_GRID_DIMENSION = 10;
          const GRID_LAYOUT_DEFAULTS = {
            seatWidth: 90,
            seatHeight: 70,
            gap: 10,
            padding: 8,
          };
          const OPTIMAL_SCORE_THRESHOLDS = {
            good: 0.1,
            warn: 0.25,
          };
          let optimalScoreTimer = null;

          function cloneStudentsForSync(students) {
            if (!Array.isArray(students)) return [];
            return students
              .map((student, index) => {
                if (!student || typeof student !== 'object') return null;
                const rawId = typeof student.id === 'string'
                  ? student.id.trim()
                  : String(student.id ?? '').trim();
                const id = rawId || String(index + 1).padStart(2, '0');
                return {
                  id,
                  first: typeof student.first === 'string' ? student.first : '',
                  last: typeof student.last === 'string' ? student.last : '',
                  ...(typeof student.rufname === 'string' && student.rufname.trim()
                    ? { rufname: student.rufname.trim() }
                    : {}),
                  performanceFlair: typeof student.performanceFlair === 'string'
                    ? student.performanceFlair.trim().toUpperCase()
                    : '',
                  portrait: student.portrait && typeof student.portrait === 'object'
                    && student.portrait.mime === 'image/webp'
                    && typeof student.portrait.data === 'string'
                    ? { mime: 'image/webp', data: student.portrait.data }
                    : null,
                  buddies: Array.isArray(student.buddies)
                    ? student.buddies.map(v => String(v)).filter(Boolean)
                    : [],
                  foes: Array.isArray(student.foes)
                    ? student.foes.map(v => String(v)).filter(Boolean)
                    : [],
                  genderPref: ['m', 'w', 'd'].includes(String(student.genderPref || '').trim().toLowerCase())
                    ? String(student.genderPref).trim().toLowerCase()
                    : '',
                  prefersAlone: Boolean(student.prefersAlone),
                };
              })
              .filter(Boolean);
          }

          const gradeStudentPortraitObjectUrls = new Map();
          let gradeStudentPortraitOverlay = null;

          function revokeGradeStudentPortraitObjectUrls() {
            removeGradeStudentPortraitOverlay();
            gradeStudentPortraitObjectUrls.forEach((url) => URL.revokeObjectURL(url));
            gradeStudentPortraitObjectUrls.clear();
          }

          function removeGradeStudentPortraitOverlay() {
            if (gradeStudentPortraitOverlay?.isConnected) gradeStudentPortraitOverlay.remove();
            gradeStudentPortraitOverlay = null;
          }

          function openGradeStudentPortraitOverlay(source) {
            if (!(source instanceof HTMLImageElement) || !source.src) return;
            removeGradeStudentPortraitOverlay();
            const rect = source.getBoundingClientRect();
            if (!rect.width || !rect.height) return;
            const viewportPadding = 16;
            const endSize = Math.min(rect.width * 3, window.innerWidth - viewportPadding * 2, window.innerHeight - viewportPadding * 2);
            const clampPosition = (value, min, max) => Math.max(min, Math.min(value, max));
            const endLeft = clampPosition(
              rect.left + rect.width / 2 - endSize / 2,
              viewportPadding,
              Math.max(viewportPadding, window.innerWidth - endSize - viewportPadding)
            );
            const endTop = clampPosition(
              rect.top + rect.height / 2 - endSize / 2,
              viewportPadding,
              Math.max(viewportPadding, window.innerHeight - endSize - viewportPadding)
            );
            const overlay = document.createElement('div');
            overlay.className = 'seat-grade-student-portrait-overlay';
            overlay.setAttribute('role', 'presentation');
            const portrait = document.createElement('img');
            portrait.className = 'seat-grade-student-portrait-overlay-image';
            portrait.src = source.currentSrc || source.src;
            portrait.alt = '';
            portrait.style.left = `${rect.left}px`;
            portrait.style.top = `${rect.top}px`;
            portrait.style.width = `${rect.width}px`;
            portrait.style.height = `${rect.height}px`;
            overlay.appendChild(portrait);
            overlay.addEventListener('click', removeGradeStudentPortraitOverlay, { once: true });
            document.body.appendChild(overlay);
            gradeStudentPortraitOverlay = overlay;
            requestAnimationFrame(() => {
              if (gradeStudentPortraitOverlay !== overlay) return;
              overlay.classList.add('is-open');
              portrait.style.left = `${endLeft}px`;
              portrait.style.top = `${endTop}px`;
              portrait.style.width = `${endSize}px`;
              portrait.style.height = `${endSize}px`;
            });
          }

          function getGradeStudentPortraitUrl(student) {
            if (!state.showGradeStudentPortraits || !student?.portrait?.data) return '';
            const data = String(student.portrait.data || '');
            const existing = gradeStudentPortraitObjectUrls.get(data);
            if (existing) return existing;
            try {
              const binary = window.atob(data);
              const bytes = new Uint8Array(binary.length);
              for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
              const url = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
              gradeStudentPortraitObjectUrls.set(data, url);
              return url;
            } catch (_error) {
              return '';
            }
          }

          function courseHasGradeStudentPortraits() {
            if (!state.showGradeStudentPortraits) return false;
            const rosters = [state.courseContext?.students, state.students];
            return rosters.some(roster => Array.isArray(roster)
              && roster.some(student => Boolean(student?.portrait?.data)));
          }

          window.addEventListener('pagehide', revokeGradeStudentPortraitObjectUrls, { once: true });

          function isCourseSeatplanMode() {
            return Boolean(state.courseContext && Number(state.courseContext.courseId) > 0);
          }

          function canSwitchCourseRoster() {
            return isCourseSeatplanMode()
              && !Number(state.courseContext?.lessonId || 0)
              && !state.courseGradeDraft
              && !state.pendingCourseGradeConfigRequestId
              && !state.pendingCourseGradeSaveRequestId;
          }

          function canResetCourseRoster() {
            return isCourseSeatplanMode()
              && !state.pendingCourseGradeConfigRequestId
              && !state.pendingCourseGradeSaveRequestId
              && !isCourseRosterSwitchPending();
          }

          function canImportGradeRoster() {
            return !isCourseSeatplanMode() || canSwitchCourseRoster();
          }

          function isCourseRosterSwitchPending() {
            return Boolean(
              state.pendingCourseSwitchCourseId
              || state.pendingCourseSaveRequestId
              || pendingGradeRosterImportRequestId
            );
          }

          function getCourseSeatplanStudents() {
            return cloneStudentsForSync(state.courseContext?.students || []);
          }

          function renderCsvStatus(label = '') {
            if (!els.csvStatus) return;
            const normalizedLabel = String(label || '').trim();
            els.csvStatus.replaceChildren();
            els.csvStatus.classList.toggle('empty-state-box', !normalizedLabel);
            if (normalizedLabel) {
              els.csvStatus.textContent = normalizedLabel;
              return;
            }
            const title = document.createElement('span');
            title.className = 'empty-state-title';
            title.textContent = 'Noch keine Datei';
            const copy = document.createElement('span');
            copy.className = 'empty-state-copy';
            copy.textContent = 'Importiere eine Namensliste, um loszulegen.';
            els.csvStatus.append(title, copy);
          }

          function updateCsvStatusDisplay() {
            if (!els.csvStatus) return;
            if (isCourseSeatplanMode()) {
              els.csvStatus.hidden = true;
              return;
            }
            els.csvStatus.hidden = false;
            renderCsvStatus(state.csvName);
          }

          function syncCourseRosterResetButton() {
            const button = els.courseRosterResetButton;
            if (!button) return;
            const visible = canSwitchCourseRoster();
            button.hidden = !visible;
            if (visible) button.disabled = isCourseRosterSwitchPending();
          }

          let courseGradeBarVisible = null;

          function syncCourseGradeOverlay() {
            const visible = isCourseGradeMode();
            if (els.courseGradeOverlay) {
              els.courseGradeOverlay.hidden = !visible;
            }
            if (courseGradeBarVisible !== visible) {
              courseGradeBarVisible = visible;
              updateGridAutoScale();
            }
            if (els.courseGradeEntryModeLabel) {
              els.courseGradeEntryModeLabel.textContent = getCourseGradeEntryModeLabel();
            }
            if (els.courseGradeEntryModeButton) {
              els.courseGradeEntryModeButton.disabled = !visible
                || Boolean(state.pendingCourseGradeSaveRequestId)
                || Boolean(state.pendingCourseGradeConfigRequestId);
            }
            const room = state.courseSeatPlans.find(plan => plan.id === state.selectedCourseSeatPlanId)?.room || '';
            els.courseGradeRoom.hidden = !visible || !room;
            els.courseGradeRoom.textContent = room ? `Raum ${room}` : '';
            els.courseGradeRoom.title = els.courseGradeRoom.textContent;
            if (els.courseGradeProgress) {
              const { done, total } = getCourseGradeProgress();
              els.courseGradeProgress.hidden = !visible || total <= 0;
              els.courseGradeProgress.textContent = total > 0 ? `${done}/${total}` : '';
              els.courseGradeProgress.classList.toggle('is-complete', total > 0 && done >= total);
              const label = isCourseGradeOccurrenceMode()
                ? `${done} von ${total} markiert`
                : `${done} von ${total} durchgegangen`;
              els.courseGradeProgress.setAttribute('aria-label', label);
              els.courseGradeProgress.dataset.tooltip = label;
            }
            if (els.courseGradeOverlaySave) {
              els.courseGradeOverlaySave.disabled = !visible
                || Boolean(state.pendingCourseGradeSaveRequestId)
                || !hasCourseGradeUnsavedChanges();
            }
            if (els.courseGradeOverlayReset) {
              els.courseGradeOverlayReset.disabled = !visible || !canResetCourseRoster();
            }
          }

          function getCourseSeatPlanForLesson() {
            return resolveCourseSeatPlan(state.courseSeatPlans, state.courseContext?.lessonSlotId);
          }

          function confirmCourseSeatplanAction(message) {
            const dialog = els.courseSeatplanConfirmDialog;
            if (!dialog || dialog.open) return Promise.resolve(false);
            els.courseSeatplanConfirmMessage.textContent = message;
            return new Promise(resolve => {
              let settled = false;
              const finish = accepted => {
                if (settled) return;
                settled = true;
                dialog.removeEventListener('cancel', onCancel);
                dialog.removeEventListener('close', onClose);
                els.courseSeatplanConfirmCancel.removeEventListener('click', onCancel);
                els.courseSeatplanConfirmAccept.removeEventListener('click', onAccept);
                if (dialog.open && typeof dialog.close === 'function') dialog.close();
                dialog.removeAttribute('open');
                resolve(accepted);
              };
              const onCancel = event => { event?.preventDefault(); finish(false); };
              const onAccept = () => finish(true);
              const onClose = () => finish(false);
              dialog.addEventListener('cancel', onCancel);
              dialog.addEventListener('close', onClose);
              els.courseSeatplanConfirmCancel.addEventListener('click', onCancel);
              els.courseSeatplanConfirmAccept.addEventListener('click', onAccept);
              if (typeof dialog.showModal === 'function') dialog.showModal();
              else dialog.setAttribute('open', 'open');
              els.courseSeatplanConfirmAccept.focus({ preventScroll: true });
            });
          }

          async function selectSavedCourseSeatPlan(planId) {
            const courseContext = state.courseContext;
            if (!courseContext || state.pendingCourseSaveRequestId) return false;
            if (state.selectedCourseSeatPlanId === planId) return true;
            if (hasUnsavedCourseSeatplanChanges() && !await confirmCourseSeatplanAction('Ungespeicherte Änderungen am Sitzplan verwerfen?')) return false;
            if (hasCourseGradeUnsavedChanges() && !await confirmCourseSeatplanAction('Ungespeicherte Noteneingaben verwerfen?')) return false;
            const selected = state.courseSeatPlans.find(plan => plan.id === planId);
            if (state.courseContext !== courseContext || (planId && !selected)) return false;
            if (isCourseGradeMode()) {
              resetCourseGradeMode();
              requestShellChromeCollapsed(false);
            }
            applyCoursePlanData(selected?.plan || null, state.courseContext.students);
            state.selectedCourseSeatPlanId = planId;
            setCourseSeatplanBaseline();
            markPlanSavedAction();
            updateCourseSeatplanUi();
            return true;
          }

          function formatSavedCourseSeatPlanDate(plan) {
            const date = new Date(plan.createdAt || plan.updatedAt);
            return Number.isNaN(date.getTime())
              ? 'Gespeicherter Sitzplan'
              : new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' }).format(date);
          }

          function formatCourseSeatPlanSlot(slot) {
            const day = ['Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.', 'So.'][slot.dayOfWeek - 1] || '';
            const startHour = Number(slot.startHour);
            const endHour = startHour + Number(slot.duration) - 1;
            const hours = endHour > startHour ? `${startHour}.–${endHour}. Stunde` : `${startHour}. Stunde`;
            const dateFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeZone: 'UTC' });
            const formatDate = date => {
              const parsed = new Date(date);
              return Number.isNaN(parsed.getTime()) ? date : dateFormat.format(parsed);
            };
            const { startDate, endDate, weekParity } = slot;
            if (startDate && startDate === endDate) {
              return `${day} ${hours} · ${formatDate(startDate)}`;
            }
            const rhythm = ['', 'ungerade Wochen', 'gerade Wochen'][weekParity] || 'jede Woche';
            const dates = [
              startDate ? `ab ${formatDate(startDate)}` : '',
              endDate ? `bis ${formatDate(endDate)}` : '',
            ].filter(Boolean).join(' ');
            return [`${day} ${hours}`, rhythm, dates].filter(Boolean).join(' · ');
          }

          function openCourseSeatPlanSettings(plan) {
            const { courseSlots } = state.courseContext;
            const dialog = els.courseSeatplanSettingsDialog;
            if (dialog.open) return;
            dialog.dataset.planId = plan.id;
            els.courseSeatplanRoom.value = plan.room || '';
            els.courseSeatplanSlots.replaceChildren();
            if (!courseSlots.length) {
              els.courseSeatplanSlots.textContent = 'Für diesen Kurs sind keine Stundenplanblöcke vorhanden.';
            }
            const assignedPlans = new Map(state.courseSeatPlans.flatMap(item =>
              (item.slotIds || []).map(slotId => [slotId, item])));
            for (const slot of courseSlots) {
              const label = document.createElement('label');
              label.className = 'course-seatplan-slot-option';
              const input = document.createElement('input');
              input.type = 'checkbox';
              input.name = 'slotId';
              input.value = String(slot.id);
              const assignedPlan = assignedPlans.get(slot.id);
              input.checked = assignedPlan?.id === plan.id;
              const text = document.createElement('span');
              text.textContent = formatCourseSeatPlanSlot(slot);
              if (assignedPlan && !input.checked) {
                const assignment = document.createElement('small');
                assignment.textContent = assignedPlan.room
                  ? `Bisher Raum ${assignedPlan.room} · ${formatSavedCourseSeatPlanDate(assignedPlan)}`
                  : `Bisher ${formatSavedCourseSeatPlanDate(assignedPlan)}`;
                text.append(assignment);
              }
              label.append(input, text);
              els.courseSeatplanSlots.append(label);
            }
            dialog.showModal();
          }

          function renderCourseSeatPlans() {
            if (!els.courseSeatplans || !els.courseSeatplansList) return;
            els.courseSeatplans.hidden = !isCourseSeatplanMode();
            els.courseSeatplansList.replaceChildren();
            if (!isCourseSeatplanMode()) return;
            if (!state.courseSeatPlans.length) {
              const empty = document.createElement('p');
              empty.textContent = 'Noch keine gespeicherten Sitzpläne.';
              els.courseSeatplansList.append(empty);
              return;
            }
            state.courseSeatPlans.forEach(plan => {
              const row = document.createElement('div');
              row.className = 'course-seatplan-item';
              row.classList.toggle('is-current', plan.isCurrent);
              row.classList.toggle('is-selected', plan.id === state.selectedCourseSeatPlanId);
              const label = document.createElement('span');
              const dateLabel = formatSavedCourseSeatPlanDate(plan);
              const roomLabel = plan.room ? `Raum ${plan.room} · ` : '';
              label.textContent = `${roomLabel}${dateLabel}${plan.isCurrent ? ' · Standard' : ''}${plan.id === state.selectedCourseSeatPlanId ? ' · Angezeigt' : ''}`;
              const actions = document.createElement('div');
              actions.className = 'course-seatplan-item-actions';
              const appendAction = (emoji, name, onClick, { disabled = false, classes = [] } = {}) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'app-action-icon';
                button.classList.add(...classes);
                button.textContent = emoji;
                button.setAttribute('aria-label', name);
                button.title = name;
                button.disabled = disabled || Boolean(state.pendingCourseSaveRequestId);
                button.addEventListener('click', onClick);
                actions.append(button);
              };
              appendAction('👁️', 'Sitzplan anzeigen', () => {
                void selectSavedCourseSeatPlan(plan.id);
              }, { disabled: plan.id === state.selectedCourseSeatPlanId });
              appendAction('⭐', plan.isCurrent ? 'Standardzuordnung aufheben' : 'Als Standard festlegen', () => {
                if (plan.isCurrent) {
                  requestCourseSeatplanSave('deactivate', plan.id);
                } else {
                  void confirmAndRequestCourseSeatplanAction('activate', plan.id);
                }
              }, { classes: plan.isCurrent ? ['course-seatplan-unset-standard'] : [] });
              appendAction('⚙️', 'Raum und Stunden zuordnen', () => openCourseSeatPlanSettings(plan),
                { disabled: isCourseGradeMode() || Boolean(state.pendingCourseGradeConfigRequestId) });
              appendAction('🗑️', 'Sitzplan löschen', () => {
                void confirmAndRequestCourseSeatplanAction('delete', plan.id, dateLabel);
              }, { classes: ['danger-action', 'course-seatplan-delete'] });
              row.append(label, actions);
              els.courseSeatplansList.append(row);
            });
          }

          function updateCourseSeatplanUi() {
            const active = isCourseSeatplanMode();
            const canSwitchRoster = canSwitchCourseRoster();
            syncCourseRosterResetButton();
            appEl.dataset.courseSeatplan = active ? '1' : '0';
            renderCourseSeatPlans();
            appEl.dataset.courseRosterSwitch = canSwitchRoster ? '1' : '0';
            if (els.exportPlan) {
              els.exportPlan.disabled = Boolean(state.pendingCourseSaveRequestId) || Boolean(state.pendingCourseGradeSaveRequestId);
              els.exportPlan.title = active
                ? 'Aktuellen Sitzplan als Datei oder im Notenmodul speichern'
                : 'Aktuellen Sitzplan als Datei speichern';
            }
            appEl.dataset.courseGradeMode = state.courseGradeDraft ? '1' : '0';
            appEl.dataset.courseGradeEntryMode = isCourseGradeOccurrenceMode()
              ? COURSE_GRADE_ENTRY_MODE_OCCURRENCE
              : COURSE_GRADE_ENTRY_MODE_GRADE;
            syncCourseGradeOverlay();
            if (els.courseGradeCompleteSave) {
              els.courseGradeCompleteSave.disabled = !Boolean(state.courseGradeDraft) || Boolean(state.pendingCourseGradeSaveRequestId);
            }
            if (els.courseGradeCompleteCancel) {
              els.courseGradeCompleteCancel.disabled = Boolean(state.pendingCourseGradeSaveRequestId);
            }
            if (els.file) {
              els.file.disabled = active;
            }
            els.csvDropZone?.classList.toggle('course-seatplan-locked', active);
            if (els.gradeRosterImportTrigger) {
              els.gradeRosterImportTrigger.disabled = isCourseRosterSwitchPending();
              els.gradeRosterImportTrigger.hidden = active && !canSwitchRoster;
              els.gradeRosterImportTrigger.title = active && !canSwitchRoster
                ? 'Dieser Sitzplan ist bereits mit einem Notenkurs verbunden.'
                : 'Namensliste aus einem Notenkurs importieren';
            }
            if (active && !canSwitchRoster) {
              closeGradeRosterImportMenu();
              if (els.gradeRosterPills) {
                els.gradeRosterPills.hidden = true;
              }
            } else {
              renderGradeRosterPills();
            }
            updateCsvStatusDisplay();
          }

          function closeGradeRosterImportMenu() {
            if (!els.gradeRosterImportMenu) return;
            els.gradeRosterImportMenu.hidden = true;
            els.gradeRosterImportMenu.replaceChildren();
            els.gradeRosterImportTrigger?.setAttribute('aria-expanded', 'false');
          }

          function showGradeRosterImportMessage(message) {
            if (!els.gradeRosterImportMenu) return;
            els.gradeRosterImportMenu.replaceChildren();
            const row = document.createElement('div');
            row.className = 'grade-roster-import-message';
            row.textContent = String(message || 'Notenkurse konnten nicht geladen werden.');
            els.gradeRosterImportMenu.append(row);
          }

          function getGradeRosterPillTextColor() {
            return '#000000';
          }

          function requestGradeRosterCourses({ interactive = false, unlock = false } = {}) {
            if (TUTORIAL_DEMO_MODE || !canImportGradeRoster() || !window.parent || window.parent === window) return;
            if (!interactive && (pendingGradeRosterCoursesRequestId || (gradeRosterCoursesState !== 'idle' && !gradeRosterCoursesOutdated))) return;
            const requestId = `seatplan-grade-roster-${createRequestId()}`;
            pendingGradeRosterCoursesRequestId = requestId;
            gradeRosterCoursesOutdated = false;
            if (interactive) {
              gradeRosterCoursesState = 'loading';
              renderGradeRosterPills();
            }
            window.parent.postMessage(withModuleFrameNonce({
              type: SEATPLAN_GRADE_ROSTER_COURSES_REQUEST_EVENT,
              detail: { requestId, returnTab: 'seatplan', interactive, unlock, restoreTabAfterUnlock: unlock }
            }), PARENT_MESSAGE_TARGET);
          }

          function refreshOutdatedGradeRosterCourses() {
            if (!gradeRosterCoursesOutdated || !seatplanTabWasActive) return;
            requestGradeRosterCourses();
          }

          function canRefreshCourseRoster() {
            return seatplanTabWasActive && isCourseSeatplanMode()
              && !isCourseRosterSwitchPending()
              && !isCourseGradeMode()
              && !state.pendingCourseGradeConfigRequestId
              && !state.pendingCourseGradeSaveRequestId;
          }

          function refreshOutdatedCourseRoster() {
            if (TUTORIAL_DEMO_MODE || !courseRosterOutdated || pendingCourseRosterRefresh || !canRefreshCourseRoster()) return;
            const context = state.courseContext;
            const requestId = createRequestId();
            pendingCourseRosterRefresh = { requestId, context };
            courseRosterOutdated = false;
            window.parent.postMessage(withModuleFrameNonce({
              type: SEATPLAN_GRADE_ROSTER_IMPORT_REQUEST_EVENT,
              detail: {
                mode: 'seatplan-refresh',
                requestId,
                courseId: context.courseId,
                lessonDate: context.lessonDate,
              }
            }), PARENT_MESSAGE_TARGET);
          }

          function handleCourseRosterRefreshResult(detail) {
            const pending = pendingCourseRosterRefresh;
            if (!pending || detail.requestId !== pending.requestId || Number(detail.courseId) !== pending.context.courseId) return;
            pendingCourseRosterRefresh = null;
            if (pending.context !== state.courseContext) return;
            if (!detail.ok || !canRefreshCourseRoster() || !Array.isArray(detail.students)) {
              const invalidatedDuringRequest = courseRosterOutdated;
              courseRosterOutdated = true;
              if (invalidatedDuringRequest) refreshOutdatedCourseRoster();
              return;
            }
            applyRefreshedCourseRoster(detail);
            refreshOutdatedCourseRoster();
          }

          function startGradeRosterImport(courseId) {
            if (TUTORIAL_DEMO_MODE || !canImportGradeRoster() || !window.parent || window.parent === window) return;
            const requestId = `seatplan-grade-roster-${createRequestId()}`;
            pendingGradeRosterImportRequestId = requestId;
            updateCourseSeatplanUi();
            window.parent.postMessage(withModuleFrameNonce({
              type: SEATPLAN_GRADE_ROSTER_IMPORT_REQUEST_EVENT,
              detail: { requestId, courseId: Number(courseId || 0), returnTab: 'seatplan' }
            }), PARENT_MESSAGE_TARGET);
          }

          async function importGradeRosterCourse(courseId) {
            const targetCourseId = Number(courseId || 0);
            if (!targetCourseId || isCourseRosterSwitchPending()) return;
            if (!isCourseSeatplanMode()) {
              startGradeRosterImport(targetCourseId);
              return;
            }
            if (!canSwitchCourseRoster() || targetCourseId === Number(state.courseContext?.courseId || 0)) return;
            if (hasUnsavedCourseSeatplanChanges()) {
              const choice = await chooseCourseSwitchAction();
              if (choice === 'save') {
                state.pendingCourseSwitchCourseId = targetCourseId;
                if (!requestCourseSeatplanSave()) {
                  state.pendingCourseSwitchCourseId = 0;
                  updateCourseSeatplanUi();
                }
                return;
              }
              if (choice !== 'discard') return;
            }
            startGradeRosterImport(targetCourseId);
          }

          function findGradeRosterCourse(courseId) {
            const id = Number(courseId || 0);
            if (!id) return null;
            return (gradeRosterCourses || []).find((course) => Number(course?.id || 0) === id) || null;
          }

          function renderCourseRosterActionChip(node, courseId, fallbackName) {
            if (!node) return;
            const course = findGradeRosterCourse(courseId);
            const color = String(course?.color || '#475569');
            node.textContent = String(course?.name || fallbackName || 'Kurs');
            node.style.background = color;
            node.style.color = getGradeRosterPillTextColor(color);
          }

          function closeCourseRosterActionDialog(returnValue = '') {
            if (!els.courseRosterActionDialog) return;
            if (typeof els.courseRosterActionDialog.close === 'function' && els.courseRosterActionDialog.open) {
              els.courseRosterActionDialog.close(returnValue);
            }
            els.courseRosterActionDialog.removeAttribute('open');
          }

          function openCourseRosterActionDialog(targetCourseId) {
            const dialog = els.courseRosterActionDialog;
            if (!dialog) {
              showMessage('Der Dialog zum Kurswechsel steht nicht zur Verfügung.', 'error');
              return Promise.resolve('');
            }
            renderCourseRosterActionChip(
              els.courseRosterActionCurrent,
              state.courseContext?.courseId,
              state.courseContext?.courseName,
            );
            renderCourseRosterActionChip(els.courseRosterActionTarget, targetCourseId, '');
            if (els.courseRosterActionUnsaved) {
              els.courseRosterActionUnsaved.hidden = !hasUnsavedCourseSeatplanChanges();
            }
            return new Promise((resolve) => {
              let settled = false;
              const finish = (choice) => {
                if (settled) return;
                settled = true;
                cleanup();
                closeCourseRosterActionDialog(choice);
                resolve(choice);
              };
              const onCancel = (event) => {
                event.preventDefault();
                finish('');
              };
              const onSwitch = () => finish('switch');
              const onAdopt = () => finish('adopt');
              const onClose = () => {
                const returnValue = dialog.returnValue === 'adopt' || dialog.returnValue === 'switch'
                  ? dialog.returnValue
                  : '';
                finish(returnValue);
              };
              const cleanup = () => {
                dialog.removeEventListener('cancel', onCancel);
                dialog.removeEventListener('close', onClose);
                els.courseRosterActionSwitch?.removeEventListener('click', onSwitch);
                els.courseRosterActionAdopt?.removeEventListener('click', onAdopt);
                els.courseRosterActionDialogCancel?.removeEventListener('click', onCancel);
              };
              dialog.addEventListener('cancel', onCancel);
              dialog.addEventListener('close', onClose);
              els.courseRosterActionSwitch?.addEventListener('click', onSwitch);
              els.courseRosterActionAdopt?.addEventListener('click', onAdopt);
              els.courseRosterActionDialogCancel?.addEventListener('click', onCancel);
              if (typeof dialog.showModal === 'function') {
                if (!dialog.open) dialog.showModal();
              } else {
                dialog.setAttribute('open', 'open');
              }
              const focusDialog = () => els.courseRosterActionSwitch?.focus({ preventScroll: true });
              if (typeof queueMicrotask === 'function') queueMicrotask(focusDialog);
              else setTimeout(focusDialog, 0);
            });
          }

          async function chooseCourseRosterAction(courseId) {
            const targetCourseId = Number(courseId || 0);
            if (!targetCourseId || isCourseRosterSwitchPending()) return;
            if (!isCourseSeatplanMode()) {
              await importGradeRosterCourse(targetCourseId);
              return;
            }
            if (!canSwitchCourseRoster() || targetCourseId === Number(state.courseContext?.courseId || 0)) return;
            const choice = await openCourseRosterActionDialog(targetCourseId);
            if (choice === 'switch') {
              await importGradeRosterCourse(targetCourseId);
              return;
            }
            if (choice === 'adopt') requestCourseSeatplanAdoption(targetCourseId);
          }

          function requestCourseSeatplanAdoption(sourceCourseId) {
            const sourceId = Number(sourceCourseId || 0);
            const targetId = Number(state.courseContext?.courseId || 0);
            if (TUTORIAL_DEMO_MODE || !sourceId || !targetId || sourceId === targetId) return;
            if (!canSwitchCourseRoster() || isCourseRosterSwitchPending()) return;
            if (!window.parent || window.parent === window) return;
            const requestId = `seatplan-course-plan-${createRequestId()}`;
            pendingGradeRosterImportRequestId = requestId;
            updateCourseSeatplanUi();
            window.parent.postMessage(withModuleFrameNonce({
              type: SEATPLAN_GRADE_ROSTER_IMPORT_REQUEST_EVENT,
              detail: {
                requestId,
                courseId: sourceId,
                targetCourseId: targetId,
                mode: 'plan',
                returnTab: 'seatplan',
              },
            }), PARENT_MESSAGE_TARGET);
          }

          function closeCourseRosterResetDialog(returnValue = '') {
            if (!els.courseRosterResetDialog) return;
            if (typeof els.courseRosterResetDialog.close === 'function' && els.courseRosterResetDialog.open) {
              els.courseRosterResetDialog.close(returnValue);
            }
            els.courseRosterResetDialog.removeAttribute('open');
          }

          function chooseCourseRosterReset() {
            const gradeMode = isCourseGradeMode();
            if (els.courseRosterResetGradeWarning) {
              els.courseRosterResetGradeWarning.hidden = !gradeMode;
            }
            if (!els.courseRosterResetDialog) {
              showMessage('Der Dialog zum Zurücksetzen des Kurses steht nicht zur Verfügung.', 'error');
              return Promise.resolve(false);
            }
            return new Promise((resolve) => {
              let settled = false;
              const finish = (confirmed) => {
                if (settled) return;
                settled = true;
                cleanup();
                closeCourseRosterResetDialog(confirmed ? 'reset' : '');
                resolve(confirmed);
              };
              const onCancel = (event) => {
                event.preventDefault();
                finish(false);
              };
              const onConfirm = () => finish(true);
              const onClose = () => finish(els.courseRosterResetDialog?.returnValue === 'reset');
              const cleanup = () => {
                els.courseRosterResetDialog?.removeEventListener('cancel', onCancel);
                els.courseRosterResetDialog?.removeEventListener('close', onClose);
                els.courseRosterResetDialogConfirm?.removeEventListener('click', onConfirm);
                els.courseRosterResetDialogAbort?.removeEventListener('click', onCancel);
              };
              els.courseRosterResetDialog.addEventListener('cancel', onCancel);
              els.courseRosterResetDialog.addEventListener('close', onClose);
              els.courseRosterResetDialogConfirm?.addEventListener('click', onConfirm);
              els.courseRosterResetDialogAbort?.addEventListener('click', onCancel);
              if (typeof els.courseRosterResetDialog.showModal === 'function') {
                if (!els.courseRosterResetDialog.open) els.courseRosterResetDialog.showModal();
              } else {
                els.courseRosterResetDialog.setAttribute('open', 'open');
              }
              const focusDialog = () => els.courseRosterResetDialogConfirm?.focus({ preventScroll: true });
              if (typeof queueMicrotask === 'function') queueMicrotask(focusDialog);
              else setTimeout(focusDialog, 0);
            });
          }

          async function resetCourseRoster() {
            if (!canResetCourseRoster()) return;
            if (!await chooseCourseRosterReset()) return;
            state.courseContext = null;
            state.courseSeatPlans = [];
            state.selectedCourseSeatPlanId = '';
            state.courseSeatplanBaseline = '';
            state.pendingCourseSwitchCourseId = 0;
            state.pendingCourseSaveRequestId = '';
            state.pendingCourseSaveRequest = null;
            state.pendingCourseGradeConfigRequestId = '';
            state.pendingCourseGradeConfigRequest = null;
            state.pendingCourseGradeSaveRequestId = '';
            state.pendingCourseGradeSaveRequest = null;
            if (isCourseGradeMode()) requestShellChromeCollapsed(false);
            resetCourseGradeMode();
            gradeRosterSelectedCourseId = 0;
            gradeRosterSelectedCourseName = '';
            state.headers = [];
            state.delim = ',';
            state.csvName = '';
            resetCourseSeatplanForStudents([]);
            closeGradeRosterImportMenu();
            updateCourseSeatplanUi();
          }

          function syncGradeRosterImportHeight() {
            els.gradeRosterPills?.parentElement?.style.removeProperty('height');
          }

          function setGradeRosterImportSurfaceVisible(visible) {
            const pills = els.gradeRosterPills;
            const surface = pills?.parentElement;
            const row = pills?.closest('.roster-import-row');
            if (surface) surface.hidden = !visible;
            row?.classList.toggle('grade-roster-import-unavailable', !visible);
          }

          function setGradeRosterImportColumns(coursePercent = 50) {
            const row = els.gradeRosterPills?.closest('.roster-import-row');
            if (!row) return;
            const normalizedCoursePercent = Math.max(50, Math.min(200 / 3, Number(coursePercent) || 50));
            row.style.setProperty('--grade-roster-csv-column', `${100 - normalizedCoursePercent}fr`);
            row.style.setProperty('--grade-roster-course-column', `${normalizedCoursePercent}fr`);
          }

          function getGradeRosterPillRowCount() {
            const pills = els.gradeRosterPills;
            if (!pills?.children.length) return 0;
            return new Set([...pills.children].map((pill) => Math.round(pill.offsetTop))).size;
          }

          function fitGradeRosterImportColumns() {
            const pills = els.gradeRosterPills;
            if (!pills || pills.clientWidth < 1 || pills.clientHeight < 1) return;
            if (window.matchMedia?.('(max-width: 420px)').matches) {
              setGradeRosterImportColumns(50);
              return;
            }
            const candidates = [...Array.from({ length: 17 }, (_, index) => 50 + index), 200 / 3];
            let bestPercent = 50;
            setGradeRosterImportColumns(bestPercent);
            let bestRows = getGradeRosterPillRowCount();
            for (const coursePercent of candidates.slice(1)) {
              setGradeRosterImportColumns(coursePercent);
              const rows = getGradeRosterPillRowCount();
              if (rows < bestRows) {
                bestRows = rows;
                bestPercent = coursePercent;
              }
            }
            setGradeRosterImportColumns(bestPercent);
          }

          function renderGradeRosterPills() {
            syncCourseRosterResetButton();
            const pills = els.gradeRosterPills;
            const trigger = els.gradeRosterImportTrigger;
            if (!pills || !trigger || !canImportGradeRoster()) return;
            const hasNoAvailableCourses = gradeRosterCoursesState === 'ready'
              && !gradeRosterHasAvailableCourses;
            setGradeRosterImportSurfaceVisible(!hasNoAvailableCourses);
            if (hasNoAvailableCourses) {
              pills.replaceChildren();
              pills.hidden = true;
              trigger.hidden = true;
              closeGradeRosterImportMenu();
              setGradeRosterImportColumns(50);
              return;
            }
            syncGradeRosterImportHeight();
            pills.replaceChildren();
            trigger.hidden = true;
            if (gradeRosterCoursesState === 'loading') {
              setGradeRosterImportColumns(50);
              const loading = document.createElement('span');
              loading.className = 'grade-roster-pills-loading';
              loading.textContent = 'Notenkurse werden geladen …';
              pills.append(loading);
              pills.hidden = false;
              return;
            }
            if (gradeRosterCoursesState !== 'ready' || !gradeRosterCourses.length) {
              setGradeRosterImportColumns(50);
              pills.hidden = true;
              trigger.hidden = false;
              return;
            }
            gradeRosterCourses.forEach((course) => {
              const button = document.createElement('button');
              const color = String(course?.color || '#475569');
              button.type = 'button';
              button.className = 'grade-roster-pill';
              button.textContent = String(course?.name || 'Kurs');
              button.style.background = color;
              button.style.color = getGradeRosterPillTextColor(color);
              const courseName = String(course?.name || '').trim();
              const isSelected = Number(course?.id || 0) === Number(state.courseContext?.courseId || 0)
                || Number(course?.id || 0) === gradeRosterSelectedCourseId
                || (gradeRosterSelectedCourseName && courseName === gradeRosterSelectedCourseName)
                || state.csvName === `${courseName} (Notenmodul)`;
              button.classList.toggle('is-imported', isSelected);
              if (isSelected) button.setAttribute('aria-current', 'true');
              const rosterLocked = isCourseSeatplanMode() && !canSwitchCourseRoster();
              button.disabled = isCourseRosterSwitchPending() || isSelected || rosterLocked;
              if (rosterLocked) button.title = 'Dieser Sitzplan ist fest mit einer Stunde verbunden.';
              else if (isCourseSeatplanMode() && !isSelected) button.title = 'Kurs wechseln oder Sitzplan übernehmen';
              button.addEventListener('click', () => { void chooseCourseRosterAction(course?.id); });
              pills.append(button);
            });
            pills.hidden = false;
            if (pills.clientWidth < 1 || pills.clientHeight < 1) {
              return;
            }
            fitGradeRosterImportColumns();
            if (pills.scrollHeight > pills.clientHeight + 1 || pills.scrollWidth > pills.clientWidth + 1) {
              pills.hidden = true;
              trigger.hidden = false;
            }
          }

          function renderGradeRosterImportCourses(detail) {
            if (!els.gradeRosterImportMenu) return;
            if (String(detail?.requestId || '') !== pendingGradeRosterCoursesRequestId) return;
            pendingGradeRosterCoursesRequestId = '';
            if (detail?.locked) {
              gradeRosterCourses = Array.isArray(detail.courses) ? detail.courses : [];
              gradeRosterHasAvailableCourses = detail.hasCourses !== false;
              gradeRosterCoursesState = 'ready';
              closeGradeRosterImportMenu();
              renderGradeRosterPills();
              return;
            }
            if (!detail?.ok) {
              if (detail?.unlockRequired || detail?.unlockCancelled) {
                closeGradeRosterImportMenu();
                updateCourseSeatplanUi();
                return;
              }
              showGradeRosterImportMessage(detail?.message || 'Notenkurse konnten nicht geladen werden.');
              gradeRosterCourses = [];
              gradeRosterCoursesState = 'error';
              renderGradeRosterPills();
              return;
            }
            gradeRosterCourses = Array.isArray(detail.courses) ? detail.courses : [];
            gradeRosterHasAvailableCourses = detail.hasCourses !== false;
            gradeRosterCoursesState = 'ready';
            closeGradeRosterImportMenu();
            renderGradeRosterPills();
          }

          function renderGradeRosterDropdownCourses(courses) {
            if (!els.gradeRosterImportMenu) return;
            if (!Array.isArray(courses) || courses.length === 0) {
              showGradeRosterImportMessage('Keine Notenkurse mit Lernenden vorhanden.');
              return;
            }
            els.gradeRosterImportMenu.replaceChildren();
            courses.forEach((course) => {
              const button = document.createElement('button');
              button.type = 'button';
              button.setAttribute('role', 'menuitem');
              button.textContent = String(course?.name || 'Kurs');
              button.addEventListener('click', () => {
                if (!isCourseSeatplanMode()) showGradeRosterImportMessage('Namensliste wird importiert …');
                void chooseCourseRosterAction(course?.id);
              });
              els.gradeRosterImportMenu.append(button);
            });
          }

          function handleGradeRosterImportResult(detail) {
            if (detail?.mode === 'seatplan-refresh') {
              handleCourseRosterRefreshResult(detail);
              return;
            }
            if (detail?.clearGradeStudentPortraits === true) {
              if (pendingCourseRosterRefresh) {
                pendingCourseRosterRefresh = null;
                courseRosterOutdated = true;
              }
              revokeGradeStudentPortraitObjectUrls();
              state.showGradeStudentPortraits = false;
              state.students.forEach((student) => { if (student) student.portrait = null; });
              if (state.courseContext?.students) {
                state.courseContext.students.forEach((student) => { if (student) student.portrait = null; });
              }
              renderSeats();
              return;
            }
            if (typeof detail?.showGradeStudentPortraits === 'boolean' && !detail?.ok) {
              revokeGradeStudentPortraitObjectUrls();
              state.showGradeStudentPortraits = detail.showGradeStudentPortraits;
              renderSeats();
              return;
            }
            const isOwnRequest = String(detail?.requestId || '') === pendingGradeRosterImportRequestId;
            if (!isOwnRequest) {
              if (detail?.ok && detail?.mode !== 'plan') {
                gradeRosterSelectedCourseId = Number(detail.courseId || 0);
                gradeRosterSelectedCourseName = String(detail.courseName || '').trim();
                renderGradeRosterPills();
              }
              return;
            }
            pendingGradeRosterImportRequestId = '';
            if (!detail?.ok) {
              if (detail?.unlockRequired || detail?.unlockCancelled) {
                closeGradeRosterImportMenu();
                return;
              }
              const message = detail?.message || 'Namensliste konnte nicht importiert werden.';
              if (els.gradeRosterImportMenu?.hidden) {
                showMessage(message, 'warn');
              } else {
                showGradeRosterImportMessage(message);
              }
              updateCourseSeatplanUi();
              requestGradeRosterCourses();
              refreshOutdatedCourseRoster();
              return;
            }
            if (detail?.mode === 'plan') {
              closeGradeRosterImportMenu();
              applyAdoptedCourseSeatplan(detail);
              refreshOutdatedCourseRoster();
              return;
            }
            gradeRosterSelectedCourseId = Number(detail.courseId || 0);
            gradeRosterSelectedCourseName = String(detail.courseName || '').trim();
            applyCourseSeatplanContext({
              courseId: gradeRosterSelectedCourseId,
              courseName: gradeRosterSelectedCourseName || 'Kurs',
              students: Array.isArray(detail.students) ? detail.students : [],
              showGradeStudentPortraits: detail.showGradeStudentPortraits === true,
              plan: detail.plan && typeof detail.plan === 'object' ? detail.plan : null,
              seatPlans: Array.isArray(detail.seatPlans) ? detail.seatPlans : [],
              courseSlots: Array.isArray(detail.courseSlots) ? detail.courseSlots : [],
              contextToken: normalizeCourseGradeToken(detail.contextToken),
              rosterToken: normalizeCourseGradeToken(detail.rosterToken),
              requestedAt: new Date().toISOString(),
            });
            renderGradeRosterPills();
            closeGradeRosterImportMenu();
            showMessage(`${Number(detail.students?.length || 0)} Lernende aus „${detail.courseName}“ importiert.`, 'success', { presentation: 'toast' });
            requestGradeRosterCourses();
          }

          function reconcileCourseSeatAssignments() {
            const validStudentIds = new Set((state.students || []).map(student => String(student.id || '')).filter(Boolean));
            Object.keys(state.seats || {}).forEach(seatId => {
              const value = state.seats[seatId];
              if (value && value !== 'TEACHER' && !validStudentIds.has(String(value))) {
                state.seats[seatId] = null;
              }
            });
            const teacherEntries = Object.entries(state.seats || {}).filter(([, value]) => value === 'TEACHER');
            teacherEntries.slice(1).forEach(([seatId]) => {
              state.seats[seatId] = null;
            });
          }

          function resetCourseSeatplanForStudents(students) {
            revokeGradeStudentPortraitObjectUrls();
            state.students = cloneStudentsForSync(students);
            state.seats = {};
            state.activeSeats = new Set();
            state.gridRows = 10;
            state.gridCols = 10;
            state.mergedPairs = new Set();
            state.conditions.teacherDistances = {};
            state.conditions.genderMode = DEFAULT_GENDER_MODE;
            state.conditions.genderMixWeight = DEFAULT_GENDER_MIX_WEIGHT;
            syncGenderConditionActivation();
            state.mergeToggleValue = 'zulässig';
            state.mergeMode = 'allow';
            state.mergeSymbolsHidden = false;
            state.seatScoresHidden = false;
            buildGrid();
            applySeatScoreVisibility();
            syncSeatScoreToggleButton();
            refreshUnseated();
            setMergeModeFromToggle(state.mergeToggleValue);
          }

          function normalizeCourseSeatPreferenceIds(values, studentId, validStudentIds) {
            const seen = new Set();
            return (Array.isArray(values) ? values : [])
              .map(value => String(value || '').trim())
              .filter(value => (
                value
                && value !== studentId
                && validStudentIds.has(value)
                && !seen.has(value)
                && (seen.add(value) || true)
              ))
              .slice(0, PREFERENCE_SLOT_COUNT);
          }

          function createCourseSeatPreferencesSnapshot(students = state.students) {
            const roster = Array.isArray(students) ? students : [];
            const validStudentIds = new Set(roster.map(student => String(student?.id || '').trim()).filter(Boolean));
            return Object.fromEntries(
              roster
                .map(student => {
                  const studentId = String(student?.id || '').trim();
                  if (!studentId) return null;
                  const genderPref = String(student?.genderPref || '').trim().toLowerCase();
                  return [studentId, {
                    genderPref: ['m', 'w', 'd'].includes(genderPref) ? genderPref : '',
                    prefersAlone: Boolean(student?.prefersAlone),
                    buddies: normalizeCourseSeatPreferenceIds(student?.buddies, studentId, validStudentIds),
                    foes: normalizeCourseSeatPreferenceIds(student?.foes, studentId, validStudentIds),
                  }];
                })
                .filter(Boolean)
                .sort(([left], [right]) => left.localeCompare(right))
            );
          }

          function applyCourseSeatPreferences(preferences, students) {
            const roster = Array.isArray(students) ? students : [];
            const validStudentIds = new Set(roster.map(student => String(student?.id || '').trim()).filter(Boolean));
            const source = preferences && typeof preferences === 'object' && !Array.isArray(preferences)
              ? preferences
              : {};
            roster.forEach(student => {
              const studentId = String(student?.id || '').trim();
              const preference = source[studentId] && typeof source[studentId] === 'object'
                ? source[studentId]
                : {};
              const genderPref = String(preference.genderPref || '').trim().toLowerCase();
              student.genderPref = ['m', 'w', 'd'].includes(genderPref) ? genderPref : '';
              student.prefersAlone = Boolean(preference.prefersAlone);
              student.buddies = normalizeCourseSeatPreferenceIds(preference.buddies, studentId, validStudentIds);
              student.foes = normalizeCourseSeatPreferenceIds(preference.foes, studentId, validStudentIds);
            });
          }

          function reconcileCourseRosterSeatState(snapshot, students) {
            const validIds = new Set(students.map(student => student.id));
            const seats = Object.fromEntries(Object.entries(snapshot.seats).map(([seat, value]) => [
              seat, value === 'TEACHER' || validIds.has(String(value)) ? value : null
            ]));
            const teacherDistances = snapshot.teacherDistances.filter(([studentId]) => validIds.has(studentId));
            applyCourseSeatPreferences(snapshot.preferences, students);
            return { ...snapshot, seats, teacherDistances, preferences: createCourseSeatPreferencesSnapshot(students) };
          }

          function applyRefreshedCourseRoster(detail) {
            const students = cloneStudentsForSync(detail.students);
            const courseName = String(detail.courseName || state.courseContext.courseName);
            const working = reconcileCourseRosterSeatState({
              seats: state.seats,
              teacherDistances: [...getTeacherDistanceMap()],
              preferences: createCourseSeatPreferencesSnapshot(),
            }, students);
            if (state.courseSeatplanBaseline) {
              const baseline = reconcileCourseRosterSeatState(
                JSON.parse(state.courseSeatplanBaseline),
                cloneStudentsForSync(detail.students),
              );
              state.courseSeatplanBaseline = JSON.stringify(baseline);
            }
            const contextToken = normalizeCourseGradeToken(detail.contextToken);
            if (state.courseContext.contextToken !== contextToken) state.courseGradeConfig = null;
            Object.assign(state.courseContext, {
              courseName,
              students: cloneStudentsForSync(detail.students),
              contextToken,
              rosterToken: normalizeCourseGradeToken(detail.rosterToken),
              gradeAssessment: detail.gradeAssessment || null,
              courseSlots: Array.isArray(detail.courseSlots) ? detail.courseSlots : state.courseContext.courseSlots,
            });
            if (gradeRosterSelectedCourseId === state.courseContext.courseId) gradeRosterSelectedCourseName = courseName;
            state.csvName = courseName;
            revokeGradeStudentPortraitObjectUrls();
            state.showGradeStudentPortraits = detail.showGradeStudentPortraits === true;
            state.students = students;
            state.seats = working.seats;
            state.conditions.teacherDistances = Object.fromEntries(working.teacherDistances);
            updateCourseSeatplanUi();
            renderSeats();
            refreshUnseated();
          }

          function applyCoursePlanData(plan, students) {
            const courseStudents = cloneStudentsForSync(students);
            if (plan && typeof plan === 'object') {
              applyCourseSeatPreferences(plan.preferences, courseStudents);
              applyPlanData({
                ...plan,
                students: courseStudents,
                csvName: String(state.courseContext?.courseName || plan.csvName || ''),
              });
              reconcileCourseSeatAssignments();
              refreshUnseated();
              renderSeats();
              return;
            }
            resetCourseSeatplanForStudents(courseStudents);
          }

          function applyAdoptedCourseSeatplan(detail) {
            const targetCourseId = Number(detail?.targetCourseId || 0);
            if (!isCourseSeatplanMode() || targetCourseId !== Number(state.courseContext?.courseId || 0)) {
              showMessage('Der Kurs hat sich zwischenzeitlich geändert. Der Sitzplan wurde nicht übernommen.', 'warn');
              updateCourseSeatplanUi();
              return;
            }
            const courseName = String(detail?.courseName || 'Kurs');
            const plan = detail?.plan && typeof detail.plan === 'object' ? detail.plan : null;
            if (!plan) {
              showMessage(`„${courseName}“ hat keinen Standardsitzplan.`, 'warn', { presentation: 'toast' });
              updateCourseSeatplanUi();
              return;
            }
            try {
              applyCoursePlanData(
                { ...plan, headers: state.headers, delim: state.delim },
                getCourseSeatplanStudents(),
              );
            } catch (error) {
              const message = error instanceof Error && error.message
                ? error.message
                : 'Der Sitzplan konnte nicht übernommen werden.';
              showMessage(message, 'warn');
              updateCourseSeatplanUi();
              return;
            }
            markUnsavedAction();
            updateCourseSeatplanUi();
            const matched = Number(detail?.matchedCount || 0);
            const seated = Number(detail?.sourceSeatedCount || 0);
            const seatSummary = seated > 0
              ? `${matched} von ${seated} Plätzen zugeordnet`
              : 'in diesem Plan war noch niemand gesetzt';
            showMessage(
              `Sitzplan aus „${courseName}“ übernommen – ${seatSummary}. Zum Sichern noch speichern.`,
              'success',
            );
          }

          function applyCourseSeatplanContext(detail) {
            if (!detail || typeof detail !== 'object') return;
            const courseId = Number(detail.courseId || 0);
            if (!courseId) return;
            courseRosterOutdated = state.courseContext?.courseId === courseId
              && Boolean(courseRosterOutdated || pendingCourseRosterRefresh);
            pendingCourseRosterRefresh = null;
            const gradeConfig = detail.gradeConfig && typeof detail.gradeConfig === 'object'
              ? detail.gradeConfig
              : null;
            preserveCourseGradeModeOnSeatplanActivation = false;
            const contextToken = normalizeCourseGradeToken(detail.contextToken || gradeConfig?.contextToken);
            const rosterToken = normalizeCourseGradeToken(detail.rosterToken || gradeConfig?.rosterToken);
            if (els.courseSeatplanSettingsDialog.open) els.courseSeatplanSettingsDialog.close();
            state.courseContext = {
              courseId,
              lessonId: Number(detail.lessonId || 0),
              lessonSlotId: Number(detail.lessonSlotId || 0),
              lessonDate: String(detail.lessonDate || ''),
              courseSlots: Array.isArray(detail.courseSlots) ? detail.courseSlots : [],
              courseName: String(detail.courseName || 'Kurs'),
              students: cloneStudentsForSync(detail.students),
              gradeAssessment: detail.gradeAssessment && typeof detail.gradeAssessment === 'object' ? { ...detail.gradeAssessment } : null,
              contextToken,
              rosterToken,
              loadedAt: String(detail.requestedAt || new Date().toISOString()),
            };
            state.courseSeatPlans = Array.isArray(detail.seatPlans) ? detail.seatPlans : [];
            state.selectedCourseSeatPlanId = getCourseSeatPlanForLesson()?.id || '';
            state.showGradeStudentPortraits = detail.showGradeStudentPortraits === true;
            state.csvName = state.courseContext.courseName;
            state.pendingCourseSwitchCourseId = 0;
            state.pendingCourseSaveRequestId = '';
            state.pendingCourseSaveRequest = null;
            state.pendingCourseGradeConfigRequestId = '';
            state.pendingCourseGradeConfigRequest = null;
            state.pendingCourseGradeSaveRequestId = '';
            state.pendingCourseGradeSaveRequest = null;
            const wasCourseGradeMode = isCourseGradeMode();
            resetCourseGradeMode();
            applyCoursePlanData(detail.plan && typeof detail.plan === 'object' ? detail.plan : null, state.courseContext.students);
            if (gradeConfig && courseGradeConfigMatchesContext(gradeConfig, state.courseContext)) {
              adoptCourseGradeConfig({ ...gradeConfig });
              preserveCourseGradeModeOnSeatplanActivation = !seatplanTabWasActive;
              startCourseGradeMode(buildCourseGradeDefaults(state.courseGradeConfig), {
                entries: state.courseGradeConfig.entries,
                entryMode: state.courseGradeConfig.entryMode,
                openFirst: true,
              });
            } else if (gradeConfig) {
              showMessage('Der Notenkontext ist nicht mehr aktuell. Bitte die Noteneingabe erneut öffnen.', 'warn');
            }
            if ((wasCourseGradeMode || gradeConfig) && !isCourseGradeMode()) requestShellChromeCollapsed(false);
            updateCourseSeatplanUi();
            setCourseSeatplanBaseline();
            markPlanSavedAction();
            refreshOutdatedCourseRoster();
          }

          function createCoursePlanSnapshot() {
            const snapshot = createPlanSnapshot();
            if (!snapshot) return null;
            const plan = {
              ...snapshot,
              preferences: createCourseSeatPreferencesSnapshot(),
            };
            delete plan.students;
            return plan;
          }

          function getCourseSeatplanSnapshotKey() {
            if (!isCourseSeatplanMode()) return '';
            const activeSeatIds = [...state.activeSeats].map(String).sort();
            const seats = Object.fromEntries(activeSeatIds.map((seatId) => [seatId, state.seats[seatId] || null]));
            const teacherDistances = [...getTeacherDistanceMap().entries()]
              .map(([studentId, maxDistance]) => [String(studentId), Number(maxDistance)])
              .sort(([left], [right]) => left.localeCompare(right));
            return JSON.stringify({
              gridRows: Number(state.gridRows) || 0,
              gridCols: Number(state.gridCols) || 0,
              activeSeatIds,
              seats,
              mergedPairs: [...state.mergedPairs].map(String).sort(),
              teacherDistances,
              preferences: createCourseSeatPreferencesSnapshot(),
              genderAlternation: Boolean(state.conditions?.genderAlternation),
              genderMode: normalizeGenderMode(state.conditions?.genderMode),
              genderMixWeight: normalizeGenderMixWeight(state.conditions?.genderMixWeight),
              mergeToggleValue: String(state.mergeToggleValue || ''),
              mergeMode: String(state.mergeMode || ''),
              mergeSymbolsHidden: Boolean(state.mergeSymbolsHidden),
              seatScoresHidden: Boolean(state.seatScoresHidden),
            });
          }

          function setCourseSeatplanBaseline() {
            state.courseSeatplanBaseline = getCourseSeatplanSnapshotKey();
          }

          function hasUnsavedCourseSeatplanChanges() {
            return Boolean(
              state.courseSeatplanBaseline
              && state.courseSeatplanBaseline !== getCourseSeatplanSnapshotKey()
            );
          }

          async function confirmAndRequestCourseSeatplanAction(action, planId, dateLabel = '') {
            const courseContext = state.courseContext;
            if (action === 'delete' && !await confirmCourseSeatplanAction(`Sitzplan vom ${dateLabel} wirklich löschen?`)) return;
            if (hasCourseGradeUnsavedChanges() && !await confirmCourseSeatplanAction('Ungespeicherte Noteneingaben verwerfen?')) return;
            if (action === 'delete' && planId === state.selectedCourseSeatPlanId
              && hasUnsavedCourseSeatplanChanges()
              && !await confirmCourseSeatplanAction('Ungespeicherte Änderungen am angezeigten Sitzplan verwerfen?')) return;
            if (state.courseContext !== courseContext) return;
            requestCourseSeatplanSave(action, planId);
          }

          function requestCourseSeatplanSave(action = 'create', planId = '', settings = null) {
            if (!isCourseSeatplanMode()) {
              return false;
            }
            if (state.pendingCourseSaveRequestId) return false;
            if (action !== 'create' && !state.courseSeatPlans.some(item => item.id === planId)) return false;
            const plan = action === 'create' ? createCoursePlanSnapshot() : null;
            if (action === 'create' && !plan) return false;
            const courseId = Number(state.courseContext?.courseId || 0);
            const contextToken = normalizeCourseGradeToken(state.courseContext?.contextToken);
            const rosterToken = normalizeCourseGradeToken(state.courseContext?.rosterToken);
            if (!courseId || !contextToken || !rosterToken) {
              showMessage('Der Kurskontext ist veraltet. Bitte den Sitzplan erneut aus der Planung öffnen.', 'error');
              return false;
            }
            const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
            state.pendingCourseSaveRequestId = requestId;
            state.pendingCourseSaveRequest = {
              requestId, courseId, contextToken, rosterToken, action, planId,
              snapshotKey: action === 'create' ? getCourseSeatplanSnapshotKey() : ''
            };
            updateCourseSeatplanUi();
            window.parent?.postMessage(withModuleFrameNonce({
              type: SEATPLAN_COURSE_SAVE_REQUEST_EVENT,
              detail: {
                requestId,
                courseId,
                lessonDate: String(state.courseContext?.lessonDate || ''),
                contextToken,
                rosterToken,
                action,
                planId,
                plan,
                ...(settings ? { settings } : {}),
              }
            }), PARENT_MESSAGE_TARGET);
            return true;
          }

          function closeCourseSwitchDialog(returnValue = '') {
            if (!els.courseSwitchDialog) return;
            if (typeof els.courseSwitchDialog.close === 'function' && els.courseSwitchDialog.open) {
              els.courseSwitchDialog.close(returnValue);
            }
            els.courseSwitchDialog.removeAttribute('open');
          }

          function chooseCourseSwitchAction() {
            if (!els.courseSwitchDialog) {
              showMessage('Der Dialog zum Kurswechsel steht nicht zur Verfügung.', 'error');
              return Promise.resolve('');
            }
            return new Promise((resolve) => {
              let settled = false;
              const finish = (action) => {
                if (settled) return;
                settled = true;
                cleanup();
                closeCourseSwitchDialog(action || '');
                resolve(action || '');
              };
              const onCancel = (event) => {
                event.preventDefault();
                finish('');
              };
              const onSave = () => finish('save');
              const onDiscard = () => finish('discard');
              const onClose = () => finish(els.courseSwitchDialog?.returnValue || '');
              const cleanup = () => {
                els.courseSwitchDialog?.removeEventListener('cancel', onCancel);
                els.courseSwitchDialog?.removeEventListener('close', onClose);
                els.courseSwitchDialogSave?.removeEventListener('click', onSave);
                els.courseSwitchDialogDiscard?.removeEventListener('click', onDiscard);
                els.courseSwitchDialogCancel?.removeEventListener('click', onCancel);
              };
              els.courseSwitchDialog.addEventListener('cancel', onCancel);
              els.courseSwitchDialog.addEventListener('close', onClose);
              els.courseSwitchDialogSave?.addEventListener('click', onSave);
              els.courseSwitchDialogDiscard?.addEventListener('click', onDiscard);
              els.courseSwitchDialogCancel?.addEventListener('click', onCancel);
              if (typeof els.courseSwitchDialog.showModal === 'function') {
                if (!els.courseSwitchDialog.open) els.courseSwitchDialog.showModal();
              } else {
                els.courseSwitchDialog.setAttribute('open', 'open');
              }
              const focusDialog = () => els.courseSwitchDialogSave?.focus({ preventScroll: true });
              if (typeof queueMicrotask === 'function') queueMicrotask(focusDialog);
              else setTimeout(focusDialog, 0);
            });
          }

          function closeCourseSaveDialog(returnValue = '') {
            if (!els.courseSaveDialog) return;
            if (typeof els.courseSaveDialog.close === 'function' && els.courseSaveDialog.open) {
              els.courseSaveDialog.close(returnValue);
            }
            els.courseSaveDialog.removeAttribute('open');
          }

          function chooseCourseSeatplanSaveTarget() {
            if (!isCourseSeatplanMode()) {
              return Promise.resolve('file');
            }
            if (!els.courseSaveDialog) {
              showMessage('Der Dialog zum Speichern steht nicht zur Verfügung.', 'error');
              return Promise.resolve('');
            }
            return new Promise(resolve => {
              let settled = false;
              const finish = (target) => {
                if (settled) return;
                settled = true;
                cleanup();
                closeCourseSaveDialog(target || '');
                resolve(target || '');
              };
              const onCancel = (event) => {
                event.preventDefault();
                finish('');
              };
              const onFile = () => finish('file');
              const onGrades = () => finish('grades');
              const onClose = () => finish(els.courseSaveDialog?.returnValue || '');
              const cleanup = () => {
                els.courseSaveDialog?.removeEventListener('cancel', onCancel);
                els.courseSaveDialog?.removeEventListener('close', onClose);
                els.courseSaveDialogFile?.removeEventListener('click', onFile);
                els.courseSaveDialogGrades?.removeEventListener('click', onGrades);
                els.courseSaveDialogCancel?.removeEventListener('click', onCancel);
              };
              els.courseSaveDialog.addEventListener('cancel', onCancel);
              els.courseSaveDialog.addEventListener('close', onClose);
              els.courseSaveDialogFile?.addEventListener('click', onFile);
              els.courseSaveDialogGrades?.addEventListener('click', onGrades);
              els.courseSaveDialogCancel?.addEventListener('click', onCancel);
              if (typeof els.courseSaveDialog.showModal === 'function') {
                if (!els.courseSaveDialog.open) els.courseSaveDialog.showModal();
              } else {
                els.courseSaveDialog.setAttribute('open', 'open');
              }
              const focusDialog = () => {
                els.courseSaveDialogGrades?.focus({ preventScroll: true });
              };
              if (typeof queueMicrotask === 'function') { queueMicrotask(focusDialog); }
              else { setTimeout(focusDialog, 0); }
            });
          }

          async function handleSeatplanSaveClick() {
            if (!isCourseSeatplanMode()) {
              await downloadSeatPlan();
              return;
            }
            const target = await chooseCourseSeatplanSaveTarget();
            if (target === 'grades') {
              if (hasCourseGradeUnsavedChanges() && !await confirmCourseSeatplanAction('Ungespeicherte Noteneingaben verwerfen?')) return;
              requestCourseSeatplanSave();
              return;
            }
            if (target === 'file') {
              await downloadSeatPlan();
            }
          }

          function handleCourseSeatplanSaveResult(detail) {
            if (!detail || typeof detail !== 'object') return;
            const requestId = String(detail.requestId || '');
            const courseId = Number(detail.courseId || 0);
            const contextToken = normalizeCourseGradeToken(detail.contextToken);
            const rosterToken = normalizeCourseGradeToken(detail.rosterToken);
            const pending = state.pendingCourseSaveRequest;
            if (
              !pending
              || !requestId
              || requestId !== state.pendingCourseSaveRequestId
              || requestId !== pending.requestId
              || courseId !== pending.courseId
              || contextToken !== pending.contextToken
              || rosterToken !== pending.rosterToken
              || !isCurrentCourseGradeContext(courseId, contextToken)
            ) {
              return;
            }
            state.pendingCourseSaveRequestId = '';
            state.pendingCourseSaveRequest = null;
            const targetCourseId = Number(state.pendingCourseSwitchCourseId || 0);
            if (detail.ok) {
              showMessage(detail.message || 'Sitzplan im Notenmodul gespeichert.', 'success', { presentation: 'toast' });
              state.courseSeatPlans = Array.isArray(detail.seatPlans) ? detail.seatPlans : state.courseSeatPlans;
              if (['create', 'activate', 'delete'].includes(pending.action) && isCourseGradeMode()) {
                resetCourseGradeMode();
                requestShellChromeCollapsed(false);
              }
              if (pending.action === 'create') {
                state.selectedCourseSeatPlanId = String(detail.selectedPlanId || '');
                state.courseSeatplanBaseline = pending.snapshotKey;
                if (!hasUnsavedCourseSeatplanChanges()) markPlanSavedAction();
              } else if (pending.action === 'delete' && pending.planId === state.selectedCourseSeatPlanId) {
                const replacement = getCourseSeatPlanForLesson() || state.courseSeatPlans[0] || null;
                state.selectedCourseSeatPlanId = replacement?.id || '';
                applyCoursePlanData(replacement?.plan || null, state.courseContext.students);
                setCourseSeatplanBaseline();
                markPlanSavedAction();
              }
              state.pendingCourseSwitchCourseId = 0;
              updateCourseSeatplanUi();
              if (targetCourseId) startGradeRosterImport(targetCourseId);
              return;
            }
            state.pendingCourseSwitchCourseId = 0;
            updateCourseSeatplanUi();
            showMessage(detail.message || 'Sitzplan konnte nicht im Notenmodul gespeichert werden.', 'error');
          }

          function createRequestId() {
            return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
          }

          function normalizeCourseGradeToken(value) {
            return String(value || '').trim();
          }

          function courseGradeConfigMatchesContext(config, context = state.courseContext) {
            if (!config || typeof config !== 'object' || !context) return false;
            const courseId = Number(config.courseId || 0);
            const contextToken = normalizeCourseGradeToken(config.contextToken);
            const rosterToken = normalizeCourseGradeToken(config.rosterToken);
            return Boolean(
              courseId
              && courseId === Number(context.courseId || 0)
              && contextToken
              && contextToken === normalizeCourseGradeToken(context.contextToken)
              && rosterToken
              && rosterToken === normalizeCourseGradeToken(context.rosterToken)
            );
          }

          function isCurrentCourseGradeContext(courseId, contextToken) {
            return Boolean(
              state.courseContext
              && Number(courseId || 0) === Number(state.courseContext.courseId || 0)
              && normalizeCourseGradeToken(contextToken)
              && normalizeCourseGradeToken(contextToken) === normalizeCourseGradeToken(state.courseContext.contextToken)
            );
          }

          function isCourseGradeMode() {
            return Boolean(state.courseGradeDraft);
          }

          function adoptCourseGradeConfig(config) {
            state.courseGradeConfig = config && typeof config === 'object' ? config : null;
            const categories = Array.isArray(config?.occurrenceCategories) ? config.occurrenceCategories : [];
            state.courseGradeOccurrenceCategories = categories
              .map(category => ({
                id: Number(category?.id || 0),
                name: String(category?.name || '').trim(),
                emoji: String(category?.emoji || '').trim(),
                polarity: String(category?.polarity || '') === 'positive' ? 'positive' : 'negative',
              }))
              .filter(category => category.id > 0);
            return state.courseGradeConfig;
          }

          function normalizeCourseGradeEntryMode(value) {
            return String(value || '').trim().toLowerCase() === COURSE_GRADE_ENTRY_MODE_OCCURRENCE
              ? COURSE_GRADE_ENTRY_MODE_OCCURRENCE
              : COURSE_GRADE_ENTRY_MODE_GRADE;
          }

          function isCourseGradeOccurrenceMode() {
            return isCourseGradeMode()
              && normalizeCourseGradeEntryMode(state.courseGradeEntryMode) === COURSE_GRADE_ENTRY_MODE_OCCURRENCE;
          }

          function getCourseGradeOccurrenceCategories() {
            return Array.isArray(state.courseGradeOccurrenceCategories)
              ? state.courseGradeOccurrenceCategories
              : [];
          }

          function findCourseGradeOccurrenceCategory(categoryId) {
            const id = Number(categoryId || 0);
            return getCourseGradeOccurrenceCategories().find(category => Number(category?.id || 0) === id) || null;
          }

          function getCourseGradeOccurrenceCategoryLabel(categoryId) {
            const category = findCourseGradeOccurrenceCategory(categoryId);
            const name = String(category?.name || '').trim() || 'Vorkommnis';
            const emoji = String(category?.emoji || '').trim();
            return emoji ? `${name} ${emoji}` : name;
          }

          function isCourseGradePositiveOccurrence() {
            return findCourseGradeOccurrenceCategory(state.courseGradeOccurrenceCategoryId)?.polarity === 'positive';
          }

          function getCourseGradeEntryModeLabel() {
            return isCourseGradeOccurrenceMode()
              ? getCourseGradeOccurrenceCategoryLabel(state.courseGradeOccurrenceCategoryId)
              : 'Einzelnote';
          }

          function normalizeCourseGradeCheckedEntries(entries) {
            const sourceEntries = Array.isArray(entries)
              ? entries
              : Object.entries(entries && typeof entries === 'object' ? entries : {})
                .map(([studentId, value]) => ({ studentId, checked: value }));
            const result = {};
            const seenStudentIds = new Set();
            let valid = true;
            sourceEntries.forEach(entry => {
              const studentId = String(entry?.studentId || '').trim();
              const rawChecked = entry?.checked !== undefined ? entry.checked : entry?.value;
              if (!studentId || !Number(studentId) || seenStudentIds.has(studentId) || rawChecked !== true) {
                valid = false;
                return;
              }
              seenStudentIds.add(studentId);
              result[studentId] = true;
            });
            return { valid, entries: result };
          }

          function isCourseGradeStudentChecked(studentId) {
            return state.courseGradeCheckedEntries?.[String(studentId || '')] === true;
          }

          function setCourseGradeOccurrenceEntry(studentId, checked) {
            const sid = String(studentId || '').trim();
            if (!sid || !isCourseGradeOccurrenceMode()) return false;
            if (!state.courseGradeCheckedEntries || typeof state.courseGradeCheckedEntries !== 'object') {
              state.courseGradeCheckedEntries = {};
            }
            if (checked) {
              state.courseGradeCheckedEntries[sid] = true;
            } else {
              delete state.courseGradeCheckedEntries[sid];
            }
            markCourseGradeStudentHandled(sid);
            return true;
          }

          function toggleCourseGradeOccurrenceEntry(studentId) {
            const sid = String(studentId || '').trim();
            if (!sid) return false;
            return setCourseGradeOccurrenceEntry(sid, !isCourseGradeStudentChecked(sid));
          }

          function buildCourseGradeOccurrenceChanges() {
            const rosterStudentIds = new Set(
              (Array.isArray(state.courseContext?.students) ? state.courseContext.students : [])
                .map(student => String(student?.id || '').trim())
                .filter(Boolean)
            );
            const originalEntries = state.courseGradeOriginalCheckedEntries && typeof state.courseGradeOriginalCheckedEntries === 'object'
              ? state.courseGradeOriginalCheckedEntries
              : {};
            const currentEntries = state.courseGradeCheckedEntries && typeof state.courseGradeCheckedEntries === 'object'
              ? state.courseGradeCheckedEntries
              : {};
            const studentIds = new Set([...Object.keys(originalEntries), ...Object.keys(currentEntries)]);
            const changes = [];
            for (const studentId of studentIds) {
              const sid = String(studentId || '').trim();
              const expectedChecked = originalEntries[sid] === true;
              const checked = currentEntries[sid] === true;
              if (!sid || !rosterStudentIds.has(sid)) {
                if (expectedChecked !== checked) {
                  return { valid: false, changes: [] };
                }
                continue;
              }
              const numericStudentId = Number(sid);
              if (!numericStudentId) {
                return { valid: false, changes: [] };
              }
              if (expectedChecked === checked) {
                continue;
              }
              changes.push({
                studentId: numericStudentId,
                expectedChecked,
                checked,
              });
            }
            return { valid: true, changes };
          }

          function hasCourseGradeUnsavedChanges() {
            if (!isCourseGradeMode()) return false;
            const delta = isCourseGradeOccurrenceMode()
              ? buildCourseGradeOccurrenceChanges()
              : buildCourseGradeChanges();
            return !delta.valid || delta.changes.length > 0;
          }

          function normalizeCourseGradeDisplaySystem(value) {
            return String(value || '').trim().toLowerCase() === COURSE_GRADE_DISPLAY_SCHOOL
              ? COURSE_GRADE_DISPLAY_SCHOOL
              : COURSE_GRADE_DISPLAY_POINTS;
          }

          function getCourseGradeDisplaySystem() {
            return normalizeCourseGradeDisplaySystem(state.courseGradeConfig?.displaySystem);
          }

          function isCourseGradeSchoolDisplay() {
            return getCourseGradeDisplaySystem() === COURSE_GRADE_DISPLAY_SCHOOL;
          }

          function formatGradeInteger(value) {
            const numeric = Math.max(0, Math.min(15, Math.round(Number(value) || 0)));
            return String(numeric).padStart(2, '0');
          }

          function parseCourseGradePointValue(raw) {
            const text = String(raw ?? '').trim();
            if (!text) return { valid: true, value: null };
            if (!/^\d+$/.test(text)) return { valid: false, value: null };
            const value = Number(text);
            if (!Number.isInteger(value) || value < 0 || value > 15) {
              return { valid: false, value: null };
            }
            return { valid: true, value };
          }

          function normalizeCourseGradeSchoolInput(raw) {
            return String(raw ?? '')
              .trim()
              .replace(/[\u2010-\u2015\u2212]/g, '-');
          }

          function parseCourseGradeSchoolValue(raw) {
            const text = normalizeCourseGradeSchoolInput(raw);
            if (!text) return { valid: true, value: null };
            if (!/^[1-6][+-]?$/.test(text)) return { valid: false, value: null };
            const value = COURSE_GRADE_SCHOOL_LABELS.indexOf(text);
            return value >= 0
              ? { valid: true, value }
              : { valid: false, value: null };
          }

          function parseCourseGradeValue(raw) {
            if (typeof raw === 'number') {
              return parseCourseGradePointValue(raw);
            }
            if (isCourseGradeSchoolDisplay()) {
              return parseCourseGradeSchoolValue(raw);
            }
            const text = String(raw ?? '').trim();
            if (!text) return { valid: true, value: null };
            return /^\d{2}$/.test(text) ? parseCourseGradePointValue(text) : { valid: false, value: null };
          }

          function formatCourseGradeValue(value) {
            if (value === null || value === undefined || value === '') return '';
            const numeric = Math.max(0, Math.min(15, Math.round(Number(value) || 0)));
            return isCourseGradeSchoolDisplay()
              ? (COURSE_GRADE_SCHOOL_LABELS[numeric] || '')
              : formatGradeInteger(numeric);
          }

          function formatCourseGradeDisplayValue(value) {
            const formatted = formatCourseGradeValue(value);
            return formatted || COURSE_GRADE_EMPTY_PLACEHOLDER;
          }

          function sanitizeCourseGradeInputValue(raw) {
            const value = String(raw || '');
            if (isCourseGradeSchoolDisplay()) {
              return normalizeCourseGradeSchoolInput(value)
                .replace(/[^1-6+-]/g, '')
                .slice(0, 2);
            }
            return value.replace(/[^\d]/g, '').slice(0, 2);
          }

          function normalizeCourseGradeEntries(entries) {
            const sourceEntries = Array.isArray(entries)
              ? entries
              : Object.entries(entries && typeof entries === 'object' ? entries : {})
                .map(([studentId, value]) => ({ studentId, value }));
            const result = {};
            const seenStudentIds = new Set();
            let valid = true;
            sourceEntries.forEach(entry => {
              const studentId = String(entry?.studentId || '').trim();
              const rawValue = entry?.value && typeof entry.value === 'object'
                ? entry.value.value
                : entry?.value;
              const parsed = parseCourseGradePointValue(rawValue);
              if (!studentId || !Number(studentId) || !parsed.valid || seenStudentIds.has(studentId)) {
                valid = false;
                return;
              }
              seenStudentIds.add(studentId);
              if (parsed.value !== null) {
                result[studentId] = parsed.value;
              }
            });
            return { valid, entries: result };
          }

          function resetCourseGradeMode() {
            state.courseGradeConfig = null;
            state.courseGradeDraft = null;
            state.courseGradeEntries = {};
            state.courseGradeOriginalEntries = {};
            state.courseGradeDeletedStudentIds = new Set();
            state.courseGradePickerStudentId = '';
            state.pendingCourseGradeStudentId = '';
            state.courseGradeCompletionPromptShown = false;
            state.courseGradeCompletionPromptArmed = false;
            state.courseGradeHandledStudentIds = new Set();
            state.courseGradeSkippedStudentIds = new Set();
            state.courseGradeClearedStudentIds = new Set();
            state.courseGradeVisitedInputStack = [];
            state.courseGradeEntryMode = COURSE_GRADE_ENTRY_MODE_GRADE;
            state.courseGradeOccurrenceCategoryId = null;
            state.courseGradeCheckedEntries = {};
            state.courseGradeOriginalCheckedEntries = {};
            hideCourseGradePicker();
            closeCourseGradeCompleteDialog();
          }

          function requestCourseGradeConfig(studentId = '', options = {}) {
            if (!isCourseSeatplanMode() || !Number(state.courseContext?.lessonId || 0)) return;
            const courseId = Number(state.courseContext?.courseId || 0);
            const contextToken = normalizeCourseGradeToken(state.courseContext?.contextToken);
            if (!courseId || !contextToken) {
              showMessage('Der Notenkontext fehlt. Bitte die Einzelleistung erneut aus der Planung öffnen.', 'error');
              return;
            }
            const entryMode = options.entryMode === undefined
              ? normalizeCourseGradeEntryMode(state.courseGradeEntryMode)
              : normalizeCourseGradeEntryMode(options.entryMode);
            const occurrenceCategoryId = entryMode === COURSE_GRADE_ENTRY_MODE_OCCURRENCE
              ? Number(
                options.occurrenceCategoryId === undefined
                  ? state.courseGradeOccurrenceCategoryId
                  : options.occurrenceCategoryId
              ) || 0
              : 0;
            if (entryMode === COURSE_GRADE_ENTRY_MODE_OCCURRENCE && !occurrenceCategoryId) {
              showMessage('Bitte eine Vorkommniskategorie auswählen.', 'warn');
              return;
            }
            state.pendingCourseGradeStudentId = String(studentId || '');
            if (state.pendingCourseGradeConfigRequestId) return;
            const requestId = createRequestId();
            state.pendingCourseGradeConfigRequestId = requestId;
            state.pendingCourseGradeConfigRequest = { requestId, courseId, contextToken };
            if (!isCourseGradeMode()) {
              state.courseGradeConfig = null;
            }
            updateCourseSeatplanUi();
            window.parent?.postMessage(withModuleFrameNonce({
              type: SEATPLAN_COURSE_GRADE_CONFIG_REQUEST_EVENT,
              detail: {
                requestId,
                courseId,
                lessonId: Number(state.courseContext.lessonId || 0),
                lessonDate: String(state.courseContext.lessonDate || ''),
                contextToken,
                entryMode,
                occurrenceCategoryId: occurrenceCategoryId || null,
              }
            }), PARENT_MESSAGE_TARGET);
          }

          function openPendingCourseGradePicker() {
            const studentId = String(state.pendingCourseGradeStudentId || '');
            if (!studentId) return;
            const input = getCourseGradeInputOrder().find(node => String(node.dataset.studentId || '') === studentId);
            if (input) {
              input.focus({ preventScroll: false });
              if (
                els.courseGradePicker?.hidden
                || String(state.courseGradePickerStudentId || '') !== studentId
              ) {
                openCourseGradePicker(input);
              }
            }
            state.pendingCourseGradeStudentId = '';
          }

          function selectStudentForCourseGrade(studentId) {
            const sid = String(studentId || '').trim();
            state.selectedStudentId = sid || null;
            updateCriteriaPanel();
            updateSeatSelectionHighlight(state.seatDiagnosticsBySeat);
          }

          function openFirstCourseGradePicker(attempt = 0) {
            const input = getCourseGradeInputOrder()[0] || null;
            if (!input) {
              if (attempt < COURSE_GRADE_INITIAL_PICKER_RETRY_LIMIT && typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => openFirstCourseGradePicker(attempt + 1));
              }
              return;
            }
            const inputRect = input.getBoundingClientRect();
            const hasUsableInputRect = inputRect.width >= 1 && inputRect.height >= 1;
            if (!hasUsableInputRect) {
              if (attempt < COURSE_GRADE_INITIAL_PICKER_RETRY_LIMIT && typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => openFirstCourseGradePicker(attempt + 1));
              }
              return;
            }
            input.focus({ preventScroll: false });
            if (
              els.courseGradePicker?.hidden
              || String(state.courseGradePickerStudentId || '') !== String(input.dataset.studentId || '')
            ) {
              openCourseGradePicker(input);
            }
          }

          function buildCourseGradeDefaults(config) {
            if (!config || typeof config !== 'object') return null;
            return {
              assessmentId: Number(config.assessmentId || 0) || null,
              title: String(config.title || '').trim(),
              halfYear: String(config.halfYear || 'h1') === 'h2' ? 'h2' : 'h1',
              weight: Math.max(1, Math.round(Number(config.weight || 1) || 1)),
              categoryId: Number(config.categoryId || 0),
              subcategoryId: Number(config.subcategoryId || 0),
            };
          }

          function requestShellChromeCollapsed(collapsed) {
            if (TUTORIAL_DEMO_MODE || !window.parent || window.parent === window) return;
            window.parent.postMessage(withModuleFrameNonce({
              type: SEATPLAN_CHROME_REQUEST_EVENT,
              detail: { collapsed: Boolean(collapsed), source: 'iframe' },
            }), PARENT_MESSAGE_TARGET);
          }

          function startCourseGradeMode(values, options = {}) {
            if (!values || typeof values !== 'object') {
              showMessage('Noteneingabe konnte nicht vorbereitet werden.', 'error');
              return false;
            }
            const categories = Array.isArray(state.courseGradeConfig?.categories)
              ? state.courseGradeConfig.categories
              : [];
            state.courseGradeConfig = {
              ...(state.courseGradeConfig || {}),
              displaySystem: normalizeCourseGradeDisplaySystem(state.courseGradeConfig?.displaySystem)
            };
            const category = categories.find(item => Number(item.id) === Number(values.categoryId)) || null;
            const subcategories = category?.subcategories || [];
            const subcategoryId = Number(values.subcategoryId || 0);
            const subcategoryValid = subcategories.length
              ? subcategories.some(item => Number(item.id) === subcategoryId)
              : subcategoryId === 0;
            if (!values.title || !category || !subcategoryValid) {
              showMessage('Bitte Titel und Kategorie sowie ggf. eine Unterkategorie auswählen.', 'warn');
              return false;
            }
            const entryMode = normalizeCourseGradeEntryMode(
              options.entryMode !== undefined ? options.entryMode : state.courseGradeConfig?.entryMode
            );
            const isOccurrenceMode = entryMode === COURSE_GRADE_ENTRY_MODE_OCCURRENCE;
            const occurrenceCategoryId = isOccurrenceMode
              ? Number(state.courseGradeConfig?.occurrenceCategoryId || 0)
              : 0;
            if (isOccurrenceMode && !findCourseGradeOccurrenceCategory(occurrenceCategoryId)) {
              showMessage('Die Vorkommniskategorie ist nicht mehr verfügbar. Bitte erneut öffnen.', 'error');
              return false;
            }
            const sourceEntries = options.entries !== undefined ? options.entries : state.courseGradeConfig?.entries;
            const normalizedEntryResult = isOccurrenceMode
              ? normalizeCourseGradeCheckedEntries(sourceEntries)
              : normalizeCourseGradeEntries(sourceEntries);
            const normalizedEntries = normalizedEntryResult.entries;
            const rosterStudentIds = new Set(
              (Array.isArray(state.courseContext?.students) ? state.courseContext.students : [])
                .map(student => String(student?.id || '').trim())
                .filter(Boolean)
            );
            if (
              !normalizedEntryResult.valid
              || Object.keys(normalizedEntries).some(studentId => !rosterStudentIds.has(String(studentId)))
            ) {
              showMessage('Die Notenkonfiguration enthält kursfremde Einträge und wurde abgelehnt.', 'error');
              return false;
            }
            state.courseGradeDraft = values;
            state.courseGradeEntryMode = entryMode;
            state.courseGradeOccurrenceCategoryId = isOccurrenceMode ? occurrenceCategoryId : null;
            state.courseGradeEntries = isOccurrenceMode ? {} : normalizedEntries;
            state.courseGradeOriginalEntries = isOccurrenceMode ? {} : { ...normalizedEntries };
            state.courseGradeCheckedEntries = isOccurrenceMode ? normalizedEntries : {};
            state.courseGradeOriginalCheckedEntries = isOccurrenceMode ? { ...normalizedEntries } : {};
            state.courseGradeDeletedStudentIds = new Set();
            state.courseGradePickerStudentId = '';
            state.courseGradeCompletionPromptShown = false;
            state.courseGradeCompletionPromptArmed = false;
            state.courseGradeHandledStudentIds = new Set();
            state.courseGradeSkippedStudentIds = new Set();
            state.courseGradeClearedStudentIds = new Set();
            state.courseGradeVisitedInputStack = [];
            if (isOccurrenceMode) {
              hideCourseGradePicker();
            }
            updateCourseSeatplanUi();
            renderSeats();
            refreshUnseated();
            requestShellChromeCollapsed(true);
            if (isOccurrenceMode) {
              state.pendingCourseGradeStudentId = '';
              return true;
            }
            if (options.openFirst) {
              requestAnimationFrame(() => openFirstCourseGradePicker());
            } else if (options.openPending !== false) {
              requestAnimationFrame(() => openPendingCourseGradePicker());
            }
            return true;
          }

          async function handleCourseGradeConfigResult(detail) {
            if (!detail || typeof detail !== 'object') return;
            const requestId = String(detail.requestId || '');
            const courseId = Number(detail.courseId || 0);
            const requestContextToken = normalizeCourseGradeToken(detail.requestContextToken);
            const pending = state.pendingCourseGradeConfigRequest;
            if (
              !pending
              || !requestId
              || requestId !== state.pendingCourseGradeConfigRequestId
              || requestId !== pending.requestId
              || courseId !== pending.courseId
              || requestContextToken !== pending.contextToken
              || !isCurrentCourseGradeContext(courseId, requestContextToken)
            ) {
              return;
            }
            state.pendingCourseGradeConfigRequestId = '';
            state.pendingCourseGradeConfigRequest = null;
            updateCourseSeatplanUi();
            if (!detail.ok) {
              state.pendingCourseGradeStudentId = '';
              if (!isCourseGradeMode()) {
                state.courseGradeConfig = null;
              }
              showMessage(detail.message || 'Noteneingabe konnte nicht vorbereitet werden.', 'error');
              return;
            }
            const contextToken = normalizeCourseGradeToken(detail.contextToken);
            const rosterToken = normalizeCourseGradeToken(detail.rosterToken);
            const config = detail.config && typeof detail.config === 'object'
              ? {
                ...detail.config,
                courseId: Number(detail.config.courseId || courseId),
                contextToken: normalizeCourseGradeToken(detail.config.contextToken || contextToken),
              }
              : null;
            if (
              !config
              || Number(config.courseId || 0) !== courseId
              || !contextToken
              || normalizeCourseGradeToken(config.contextToken) !== contextToken
              || !rosterToken
              || normalizeCourseGradeToken(config.rosterToken) !== rosterToken
            ) {
              state.pendingCourseGradeStudentId = '';
              state.courseGradeConfig = null;
              showMessage('Die Notenkonfiguration ist veraltet oder unvollständig. Bitte erneut öffnen.', 'error');
              return;
            }
            const courseContext = state.courseContext;
            if (Array.isArray(detail.seatPlans)) {
              const studentId = state.pendingCourseGradeStudentId;
              state.courseSeatPlans = detail.seatPlans;
              courseContext.lessonSlotId = Number(detail.lessonSlotId || 0);
              const planId = getCourseSeatPlanForLesson()?.id || '';
              if (planId !== state.selectedCourseSeatPlanId) {
                const selected = await selectSavedCourseSeatPlan(planId);
                if (state.courseContext !== courseContext || state.pendingCourseGradeConfigRequest) return;
                if (!selected) {
                  state.pendingCourseGradeStudentId = '';
                  updateCourseSeatplanUi();
                  return;
                }
                state.pendingCourseGradeStudentId = studentId;
              }
            }
            state.courseContext.contextToken = contextToken;
            state.courseContext.rosterToken = rosterToken;
            if (!courseGradeConfigMatchesContext(config)) {
              state.pendingCourseGradeStudentId = '';
              state.courseGradeConfig = null;
              showMessage('Die Notenkonfiguration ist veraltet oder unvollständig. Bitte erneut öffnen.', 'error');
              return;
            }
            adoptCourseGradeConfig(config);
            if (!startCourseGradeMode(buildCourseGradeDefaults(state.courseGradeConfig), {
              entryMode: state.courseGradeConfig.entryMode,
            })) {
              state.pendingCourseGradeStudentId = '';
            }
          }

          function setCourseGradeEntry(studentId, value, options = {}) {
            const sid = String(studentId || '');
            if (!sid) return false;
            const parsed = parseCourseGradeValue(value);
            if (!parsed.valid) return false;
            if (!(state.courseGradeDeletedStudentIds instanceof Set)) {
              state.courseGradeDeletedStudentIds = new Set();
            }
            if (parsed.value === null) {
              delete state.courseGradeEntries[sid];
              if (options.markCleared === true) {
                state.courseGradeClearedStudentIds.add(sid);
              }
              if (Object.prototype.hasOwnProperty.call(state.courseGradeOriginalEntries || {}, sid)) {
                state.courseGradeDeletedStudentIds.add(sid);
              } else {
                state.courseGradeDeletedStudentIds.delete(sid);
              }
            } else {
              state.courseGradeEntries[sid] = parsed.value;
              state.courseGradeDeletedStudentIds.delete(sid);
              clearCourseGradeStudentSkipped(sid);
              state.courseGradeClearedStudentIds.delete(sid);
              markCourseGradeStudentHandled(sid);
            }
            updateCourseGradeEmptyPlaceholdersForStudent(sid);
            if (options.armCompletion === true || options.prompt === true) {
              state.courseGradeCompletionPromptArmed = true;
            }
            syncCourseGradeOverlay();
            checkCourseGradeCompletionPrompt({ allowOpen: Boolean(options.prompt) });
            return true;
          }

          function applyCourseGradeEmptyPlaceholder(input) {
            if (!(input instanceof HTMLInputElement)) return;
            const sid = String(input.dataset.studentId || '');
            const showPlaceholder = Boolean(sid) && !input.value
              && (isCourseGradeStudentSkipped(sid) || state.courseGradeClearedStudentIds.has(sid));
            input.placeholder = showPlaceholder ? COURSE_GRADE_EMPTY_PLACEHOLDER : '';
          }

          function updateCourseGradeEmptyPlaceholdersForStudent(studentId) {
            const sid = String(studentId || '');
            if (!sid) return;
            document.querySelectorAll("input[data-course-grade-input='1']").forEach(input => {
              if (String(input.dataset.studentId || '') !== sid) return;
              applyCourseGradeEmptyPlaceholder(input);
            });
          }

          function updateCourseGradeInputsForStudent(studentId) {
            const sid = String(studentId || '');
            document.querySelectorAll("input[data-course-grade-input='1']").forEach(input => {
              if (String(input.dataset.studentId || '') !== sid) return;
              const value = state.courseGradeEntries[sid];
              input.value = value === undefined ? '' : formatCourseGradeValue(value);
              input.classList.remove('invalid');
              applyCourseGradeEmptyPlaceholder(input);
            });
          }

          function updateCourseGradeActiveStudentHighlight() {
            const activeStudentId = isCourseGradeMode() ? String(state.courseGradePickerStudentId || '') : '';
            document.querySelectorAll('.seat-grade-name').forEach(node => {
              const content = node.closest('.seat-content');
              const isActive = Boolean(activeStudentId && content && String(content.dataset.sid || '') === activeStudentId);
              node.classList.toggle('is-course-grade-active', isActive);
              content?.classList.toggle('is-course-grade-active', isActive);
            });
          }

          function markCourseGradeStudentHandled(studentId) {
            const sid = String(studentId || '').trim();
            if (!sid) return false;
            if (!(state.courseGradeHandledStudentIds instanceof Set)) {
              state.courseGradeHandledStudentIds = new Set();
            }
            state.courseGradeHandledStudentIds.add(sid);
            return true;
          }

          function markCourseGradeStudentSkipped(studentId) {
            const sid = String(studentId || '').trim();
            if (!sid) return false;
            if (!(state.courseGradeSkippedStudentIds instanceof Set)) {
              state.courseGradeSkippedStudentIds = new Set();
            }
            state.courseGradeSkippedStudentIds.add(sid);
            return true;
          }

          function clearCourseGradeStudentSkipped(studentId) {
            const sid = String(studentId || '').trim();
            if (!sid) return false;
            return Boolean(state.courseGradeSkippedStudentIds?.delete(sid));
          }

          function isCourseGradeStudentSkipped(studentId) {
            const sid = String(studentId || '').trim();
            if (!sid) return false;
            return Boolean(state.courseGradeSkippedStudentIds?.has(sid));
          }

          function formatCourseGradeInputDisplay(input, options = {}) {
            if (!(input instanceof HTMLInputElement)) return false;
            const parsed = parseCourseGradeValue(input.value);
            input.classList.toggle('invalid', !parsed.valid);
            if (parsed.valid && parsed.value !== null) {
              setCourseGradeEntry(input.dataset.studentId || '', parsed.value);
              input.value = formatCourseGradeValue(parsed.value);
            } else if (parsed.valid && parsed.value === null) {
              setCourseGradeEntry(input.dataset.studentId || '', '');
            }
            if (parsed.valid && options.checkCompletion) {
              checkCourseGradeCompletionPrompt({ allowOpen: true });
            }
            return parsed.valid;
          }

          function getCourseGradeInputOrder() {
            return [...document.querySelectorAll("input[data-course-grade-input='1']")]
              .filter(input => input instanceof HTMLInputElement && !input.disabled);
          }

          function getCourseGradeInputIndex(inputs, input) {
            const directIndex = inputs.indexOf(input);
            if (directIndex >= 0) return directIndex;
            const studentId = String(input?.dataset?.studentId || '');
            return studentId
              ? inputs.findIndex(candidate => String(candidate.dataset.studentId || '') === studentId)
              : -1;
          }

          function getCourseGradeInputSeatId(input) {
            return String(input?.closest?.('.seat')?.dataset?.seat || '');
          }

          function findNextCourseGradeInput(currentInput) {
            const inputs = getCourseGradeInputOrder();
            if (!inputs.length) return null;
            const currentIndex = getCourseGradeInputIndex(inputs, currentInput);
            const current = inputs[currentIndex] || null;
            const currentSeatId = getCourseGradeInputSeatId(current);
            const inputBySeatId = new Map(
              inputs
                .map(input => [getCourseGradeInputSeatId(input), input])
                .filter(([seatId]) => Boolean(seatId))
            );
            const handledStudentIds = state.courseGradeHandledStudentIds instanceof Set
              ? state.courseGradeHandledStudentIds
              : new Set();
            const handledSeatIds = new Set(
              inputs
                .filter(input => handledStudentIds.has(String(input.dataset.studentId || '')))
                .map(getCourseGradeInputSeatId)
                .filter(Boolean)
            );
            const nextSeat = findNextCourseGradeSeat({
              currentSeatId,
              seatIds: inputs.map(getCourseGradeInputSeatId),
              visitedSeatIds: handledSeatIds,
            });
            const nextInput = nextSeat ? inputBySeatId.get(nextSeat.seatId) : null;
            return nextInput ? { input: nextInput, completedPass: nextSeat.completedPass } : null;
          }

          function focusNextCourseGradeInput(currentInput) {
            const nextState = findNextCourseGradeInput(currentInput);
            if (!nextState?.input) return;
            if (nextState.completedPass) {
              if (
                checkCourseGradeCompletionPrompt({ allowOpen: true })
                || state.courseGradeCompletionPromptShown
              ) {
                return;
              }
            }
            const next = nextState.input;
            if (next) {
              pushCourseGradeVisitedInput(currentInput);
              next.focus({ preventScroll: false });
              openCourseGradePicker(next);
            }
          }

          function pushCourseGradeVisitedInput(input) {
            const studentId = String(input?.dataset?.studentId || '');
            if (!studentId) return;
            if (!Array.isArray(state.courseGradeVisitedInputStack)) {
              state.courseGradeVisitedInputStack = [];
            }
            state.courseGradeVisitedInputStack.push(studentId);
          }

          function focusPreviousCourseGradeInput() {
            const stack = Array.isArray(state.courseGradeVisitedInputStack)
              ? state.courseGradeVisitedInputStack
              : [];
            const inputs = getCourseGradeInputOrder();
            while (stack.length) {
              const studentId = String(stack.pop() || '');
              const previous = studentId
                ? inputs.find(candidate => String(candidate.dataset.studentId || '') === studentId)
                : null;
              if (!previous) continue;
              hideCourseGradePicker();
              previous.focus({ preventScroll: false });
              openCourseGradePicker(previous);
              return true;
            }
            return false;
          }

          function advanceCourseGradeInput(currentInput, options = {}) {
            if (!(currentInput instanceof HTMLInputElement)) return false;
            if (options.closePicker) {
              hideCourseGradePicker();
            }
            const moveFocus = () => {
              if (!isCourseGradeMode()) return;
              focusNextCourseGradeInput(currentInput);
            };
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(moveFocus);
            } else {
              setTimeout(moveFocus, 0);
            }
            return true;
          }

          function hideCourseGradePicker(event = null) {
            if (!els.courseGradePicker) return;
            if (event?.target && els.courseGradePicker.contains(event.target)) {
              return;
            }
            courseGradePickerPositionSequence += 1;
            if (courseGradePickerPositionFrame && typeof cancelAnimationFrame === 'function') {
              cancelAnimationFrame(courseGradePickerPositionFrame);
            }
            courseGradePickerPositionFrame = 0;
            els.courseGradePicker.hidden = true;
            els.courseGradePicker.style.visibility = 'hidden';
            els.courseGradePicker.dataset.positionReady = 'false';
            els.courseGradePicker.setAttribute('aria-hidden', 'true');
            els.courseGradePicker.textContent = '';
            state.courseGradePickerStudentId = '';
            updateCourseGradeActiveStudentHighlight();
          }

          function closeCourseGradeEntryModeDialog(returnValue = '') {
            if (!els.courseGradeEntryModeDialog) return;
            if (typeof els.courseGradeEntryModeDialog.close === 'function' && els.courseGradeEntryModeDialog.open) {
              els.courseGradeEntryModeDialog.close(returnValue);
            }
            els.courseGradeEntryModeDialog.removeAttribute('open');
          }

          function buildCourseGradeEntryModeChoices() {
            const choices = [{
              value: COURSE_GRADE_ENTRY_MODE_GRADE,
              label: 'Einzelnote',
              entryMode: COURSE_GRADE_ENTRY_MODE_GRADE,
              occurrenceCategoryId: null,
            }];
            getCourseGradeOccurrenceCategories().forEach(category => {
              const id = Number(category?.id || 0);
              if (!id) return;
              choices.push({
                value: `${COURSE_GRADE_ENTRY_MODE_OCCURRENCE}:${id}`,
                label: getCourseGradeOccurrenceCategoryLabel(id),
                entryMode: COURSE_GRADE_ENTRY_MODE_OCCURRENCE,
                occurrenceCategoryId: id,
              });
            });
            return choices;
          }

          function getCurrentCourseGradeEntryModeValue() {
            return isCourseGradeOccurrenceMode()
              ? `${COURSE_GRADE_ENTRY_MODE_OCCURRENCE}:${Number(state.courseGradeOccurrenceCategoryId || 0)}`
              : COURSE_GRADE_ENTRY_MODE_GRADE;
          }

          function renderCourseGradeEntryModeOptions(choices, selectedValue) {
            const container = els.courseGradeEntryModeOptions;
            if (!container) return;
            container.textContent = '';
            choices.forEach(choice => {
              const option = document.createElement('label');
              option.className = 'course-grade-entry-mode-option';
              const input = document.createElement('input');
              input.type = 'radio';
              input.name = 'course-grade-entry-mode';
              input.value = choice.value;
              input.checked = choice.value === selectedValue;
              const text = document.createElement('span');
              text.textContent = choice.label;
              option.append(input, text);
              container.append(option);
            });
          }

          function readCourseGradeEntryModeSelection(choices) {
            const selected = els.courseGradeEntryModeOptions
              ?.querySelector("input[name='course-grade-entry-mode']:checked");
            const value = String(selected?.value || '');
            return choices.find(choice => choice.value === value) || null;
          }

          function openCourseGradeEntryModeDialog() {
            if (!isCourseGradeMode()) return Promise.resolve(null);
            const choices = buildCourseGradeEntryModeChoices();
            const currentValue = getCurrentCourseGradeEntryModeValue();
            const dirty = hasCourseGradeUnsavedChanges();
            if (!els.courseGradeEntryModeDialog || !els.courseGradeEntryModeOptions) {
              showMessage('Der Dialog für die Erfassungsart steht nicht zur Verfügung.', 'error');
              return Promise.resolve(null);
            }
            renderCourseGradeEntryModeOptions(choices, currentValue);
            if (els.courseGradeEntryModeUnsaved) {
              els.courseGradeEntryModeUnsaved.hidden = !dirty;
            }
            if (els.courseGradeEntryModeApply) {
              els.courseGradeEntryModeApply.hidden = dirty;
            }
            if (els.courseGradeEntryModeDiscard) {
              els.courseGradeEntryModeDiscard.hidden = !dirty;
            }
            if (els.courseGradeEntryModeSave) {
              els.courseGradeEntryModeSave.hidden = !dirty;
            }
            return new Promise(resolve => {
              let settled = false;
              const finish = (action) => {
                if (settled) return;
                settled = true;
                const choice = action ? readCourseGradeEntryModeSelection(choices) : null;
                cleanup();
                closeCourseGradeEntryModeDialog(action || '');
                if (!action || !choice || choice.value === currentValue) {
                  resolve(null);
                  return;
                }
                resolve({ ...choice, action });
              };
              const onCancel = (event) => {
                event.preventDefault();
                finish('');
              };
              const onApply = () => finish('apply');
              const onDiscard = () => finish('discard');
              const onSave = () => finish('save');
              const onClose = () => finish('');
              const cleanup = () => {
                els.courseGradeEntryModeDialog?.removeEventListener('cancel', onCancel);
                els.courseGradeEntryModeDialog?.removeEventListener('close', onClose);
                els.courseGradeEntryModeCancel?.removeEventListener('click', onCancel);
                els.courseGradeEntryModeApply?.removeEventListener('click', onApply);
                els.courseGradeEntryModeDiscard?.removeEventListener('click', onDiscard);
                els.courseGradeEntryModeSave?.removeEventListener('click', onSave);
              };
              els.courseGradeEntryModeDialog.addEventListener('cancel', onCancel);
              els.courseGradeEntryModeDialog.addEventListener('close', onClose);
              els.courseGradeEntryModeCancel?.addEventListener('click', onCancel);
              els.courseGradeEntryModeApply?.addEventListener('click', onApply);
              els.courseGradeEntryModeDiscard?.addEventListener('click', onDiscard);
              els.courseGradeEntryModeSave?.addEventListener('click', onSave);
              if (typeof els.courseGradeEntryModeDialog.showModal === 'function') {
                if (!els.courseGradeEntryModeDialog.open) els.courseGradeEntryModeDialog.showModal();
              } else {
                els.courseGradeEntryModeDialog.setAttribute('open', 'open');
              }
              const focusDialog = () => {
                const primary = dirty ? els.courseGradeEntryModeSave : els.courseGradeEntryModeApply;
                primary?.focus({ preventScroll: true });
              };
              if (typeof queueMicrotask === 'function') queueMicrotask(focusDialog);
              else setTimeout(focusDialog, 0);
            });
          }

          async function chooseCourseGradeEntryMode() {
            if (!isCourseGradeMode() || state.pendingCourseGradeSaveRequestId || state.pendingCourseGradeConfigRequestId) {
              return false;
            }
            hideCourseGradePicker();
            const choice = await openCourseGradeEntryModeDialog();
            if (!choice) return false;
            if (choice.action === 'save') {
              state.pendingCourseGradeModeSwitch = {
                entryMode: choice.entryMode,
                occurrenceCategoryId: choice.occurrenceCategoryId,
              };
              if (!await requestCourseGradeSave()) {
                state.pendingCourseGradeModeSwitch = null;
                return false;
              }
              return true;
            }
            if (choice.action === 'discard') {
              state.courseGradeEntries = { ...state.courseGradeOriginalEntries };
              state.courseGradeCheckedEntries = { ...state.courseGradeOriginalCheckedEntries };
              state.courseGradeDeletedStudentIds = new Set();
            }
            requestCourseGradeConfig('', {
              entryMode: choice.entryMode,
              occurrenceCategoryId: choice.occurrenceCategoryId,
            });
            return true;
          }

          function closeCourseGradeCompleteDialog() {
            if (!els.courseGradeCompleteDialog) return;
            if (typeof els.courseGradeCompleteDialog.close === 'function' && els.courseGradeCompleteDialog.open) {
              els.courseGradeCompleteDialog.close('');
            }
            els.courseGradeCompleteDialog.removeAttribute('open');
          }

          function closeCourseGradeDeleteDialog(returnValue = '') {
            if (!els.courseGradeDeleteDialog) return;
            if (typeof els.courseGradeDeleteDialog.close === 'function' && els.courseGradeDeleteDialog.open) {
              els.courseGradeDeleteDialog.close(returnValue);
            }
            els.courseGradeDeleteDialog.removeAttribute('open');
          }

          function chooseCourseGradeDeletion(deletedChanges, occurrenceMode) {
            const count = Array.isArray(deletedChanges) ? deletedChanges.length : 0;
            if (!count || !els.courseGradeDeleteDialog) {
              showMessage('Die Löschung konnte nicht bestätigt werden.', 'error');
              return Promise.resolve(false);
            }
            const item = occurrenceMode
              ? (count === 1 ? 'Vorkommnis' : 'Vorkommnisse')
              : (count === 1 ? 'Note' : 'Noten');
            if (els.courseGradeDeleteDialogMessage) {
              els.courseGradeDeleteDialogMessage.textContent = `${count} vorhandene ${item} wirklich im Notenmodul löschen?`;
            }
            if (els.courseGradeDeleteDialogConfirm) {
              els.courseGradeDeleteDialogConfirm.textContent = `${item} löschen`;
            }
            return new Promise(resolve => {
              let settled = false;
              const finish = (confirmed) => {
                if (settled) return;
                settled = true;
                cleanup();
                closeCourseGradeDeleteDialog(confirmed ? 'delete' : '');
                resolve(confirmed);
              };
              const onCancel = event => {
                event.preventDefault();
                finish(false);
              };
              const onConfirm = () => finish(true);
              const onClose = () => finish(els.courseGradeDeleteDialog?.returnValue === 'delete');
              const cleanup = () => {
                els.courseGradeDeleteDialog?.removeEventListener('cancel', onCancel);
                els.courseGradeDeleteDialog?.removeEventListener('close', onClose);
                els.courseGradeDeleteDialogConfirm?.removeEventListener('click', onConfirm);
                els.courseGradeDeleteDialogCancel?.removeEventListener('click', onCancel);
              };
              els.courseGradeDeleteDialog.addEventListener('cancel', onCancel);
              els.courseGradeDeleteDialog.addEventListener('close', onClose);
              els.courseGradeDeleteDialogConfirm?.addEventListener('click', onConfirm);
              els.courseGradeDeleteDialogCancel?.addEventListener('click', onCancel);
              if (typeof els.courseGradeDeleteDialog.showModal === 'function') {
                if (!els.courseGradeDeleteDialog.open) els.courseGradeDeleteDialog.showModal();
              } else {
                els.courseGradeDeleteDialog.setAttribute('open', 'open');
              }
              const focusConfirm = () => els.courseGradeDeleteDialogConfirm?.focus({ preventScroll: true });
              if (typeof queueMicrotask === 'function') queueMicrotask(focusConfirm);
              else setTimeout(focusConfirm, 0);
            });
          }

          function getSeatedCourseGradeStudentIds() {
            return Array.from(new Set(
              Object.values(state.seats || {})
                .map(value => String(value || '').trim())
                .filter(value => value && value !== 'TEACHER')
            ));
          }

          function isCourseGradeStudentDone(studentId) {
            const sid = String(studentId || '');
            if (!sid) return false;
            if (isCourseGradeOccurrenceMode()) {
              return isCourseGradeStudentChecked(sid);
            }
            return Boolean(state.courseGradeHandledStudentIds?.has(sid));
          }

          function getCourseGradeProgress() {
            const seatedIds = getSeatedCourseGradeStudentIds();
            return {
              done: seatedIds.filter(isCourseGradeStudentDone).length,
              total: seatedIds.length,
            };
          }

          function isCourseGradePromptReadyForSeatedStudents() {
            const seatedIds = getSeatedCourseGradeStudentIds();
            if (!seatedIds.length) return false;
            return seatedIds.every(isCourseGradeStudentDone);
          }

          function openCourseGradeCompleteDialog() {
            if (!isCourseGradeMode() || isCourseGradeOccurrenceMode() || state.pendingCourseGradeSaveRequestId) return;
            if (!isCourseGradePromptReadyForSeatedStudents()) return;
            hideCourseGradePicker();
            updateCourseSeatplanUi();
            if (!els.courseGradeCompleteDialog) {
              showMessage('Der Dialog zum Speichern der Noten steht nicht zur Verfügung.', 'error');
              return;
            }
            if (els.courseGradeCompleteDialog.open) return;
            if (typeof els.courseGradeCompleteDialog.showModal === 'function') {
              els.courseGradeCompleteDialog.showModal();
            } else {
              els.courseGradeCompleteDialog.setAttribute('open', 'open');
            }
            const focusSave = () => {
              els.courseGradeCompleteSave?.focus({ preventScroll: true });
            };
            if (typeof queueMicrotask === 'function') { queueMicrotask(focusSave); }
            else { setTimeout(focusSave, 0); }
          }

          function checkCourseGradeCompletionPrompt(options = {}) {
            if (!isCourseGradeMode() || isCourseGradeOccurrenceMode()) return false;
            if (!state.courseGradeCompletionPromptArmed) return false;
            if (!isCourseGradePromptReadyForSeatedStudents()) {
              state.courseGradeCompletionPromptShown = false;
              return false;
            }
            if (!options.allowOpen) {
              return false;
            }
            if (state.courseGradeCompletionPromptShown || state.pendingCourseGradeSaveRequestId) {
              return false;
            }
            state.courseGradeCompletionPromptShown = true;
            requestAnimationFrame(() => openCourseGradeCompleteDialog());
            return true;
          }

          function positionCourseGradePicker(input) {
            if (!els.courseGradePicker || !(input instanceof HTMLElement) || !input.isConnected) return null;
            const seat = input.closest('.seat');
            const anchorRect = (seat instanceof HTMLElement ? seat : input).getBoundingClientRect();
            const inputRect = input.getBoundingClientRect();
            const hasUsableRect = rect => (
              rect
              && Number.isFinite(rect.left)
              && Number.isFinite(rect.top)
              && Number.isFinite(rect.width)
              && Number.isFinite(rect.height)
              && rect.width >= 1
              && rect.height >= 1
            );
            if (!hasUsableRect(anchorRect) || !hasUsableRect(inputRect)) return null;
            const margin = 8;
            const gap = 10;
            const pickerRect = els.courseGradePicker.getBoundingClientRect();
            if (!hasUsableRect(pickerRect)) return null;
            const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
            const viewportMaxLeft = Math.max(margin, window.innerWidth - pickerRect.width - margin);
            const viewportMaxTop = Math.max(margin, window.innerHeight - pickerRect.height - margin);
            const centeredTop = anchorRect.top + ((anchorRect.height - pickerRect.height) / 2);
            const centeredLeft = anchorRect.left + ((anchorRect.width - pickerRect.width) / 2);
            const candidates = [
              {
                left: anchorRect.right + gap,
                top: clamp(centeredTop, margin, viewportMaxTop),
                fits: anchorRect.right + gap + pickerRect.width <= window.innerWidth - margin
              },
              {
                left: anchorRect.left - pickerRect.width - gap,
                top: clamp(centeredTop, margin, viewportMaxTop),
                fits: anchorRect.left - pickerRect.width - gap >= margin
              },
              {
                left: clamp(centeredLeft, margin, viewportMaxLeft),
                top: anchorRect.bottom + gap,
                fits: anchorRect.bottom + gap + pickerRect.height <= window.innerHeight - margin
              },
              {
                left: clamp(centeredLeft, margin, viewportMaxLeft),
                top: anchorRect.top - pickerRect.height - gap,
                fits: anchorRect.top - pickerRect.height - gap >= margin
              }
            ];
            const preferred = candidates.find(candidate => candidate.fits) || candidates
              .map(candidate => ({
                ...candidate,
                left: clamp(candidate.left, margin, viewportMaxLeft),
                top: clamp(candidate.top, margin, viewportMaxTop)
              }))
              .sort((a, b) => {
                const overlapArea = (candidate) => {
                  const overlapX = Math.max(0, Math.min(candidate.left + pickerRect.width, anchorRect.right) - Math.max(candidate.left, anchorRect.left));
                  const overlapY = Math.max(0, Math.min(candidate.top + pickerRect.height, anchorRect.bottom) - Math.max(candidate.top, anchorRect.top));
                  return overlapX * overlapY;
                };
                return overlapArea(a) - overlapArea(b);
              })[0];
            const left = clamp(preferred.left, margin, viewportMaxLeft);
            const top = clamp(preferred.top, margin, viewportMaxTop);
            els.courseGradePicker.style.left = `${Math.round(left)}px`;
            els.courseGradePicker.style.top = `${Math.round(top)}px`;
            return {
              signature: [
                anchorRect.left,
                anchorRect.top,
                anchorRect.width,
                anchorRect.height,
                inputRect.top,
                pickerRect.width,
                pickerRect.height,
                left,
                top,
              ].map(value => Math.round(value * 2) / 2).join(':'),
            };
          }

          function getActiveCourseGradePickerInput() {
            const studentId = String(state.courseGradePickerStudentId || '').trim();
            if (!studentId) return null;
            return getCourseGradeInputOrder().find(
              input => String(input.dataset.studentId || '').trim() === studentId
            ) || null;
          }

          function scheduleCourseGradePickerPosition(options = {}) {
            if (!els.courseGradePicker || els.courseGradePicker.hidden) return;
            const sequence = ++courseGradePickerPositionSequence;
            if (courseGradePickerPositionFrame && typeof cancelAnimationFrame === 'function') {
              cancelAnimationFrame(courseGradePickerPositionFrame);
            }
            const requireStable = options.requireStable === true
              || els.courseGradePicker.dataset.positionReady !== 'true';
            let previousSignature = '';
            let stableFrames = 0;
            let attempt = 0;
            const run = () => {
              courseGradePickerPositionFrame = 0;
              if (
                sequence !== courseGradePickerPositionSequence
                || els.courseGradePicker?.hidden
                || !isCourseGradeMode()
              ) {
                return;
              }
              const input = getActiveCourseGradePickerInput();
              const positioned = input ? positionCourseGradePicker(input) : null;
              attempt += 1;
              if (positioned) {
                if (positioned.signature === previousSignature) {
                  stableFrames += 1;
                } else {
                  previousSignature = positioned.signature;
                  stableFrames = 0;
                }
                if (!requireStable || stableFrames >= 1 || typeof requestAnimationFrame !== 'function') {
                  els.courseGradePicker.dataset.positionReady = 'true';
                  els.courseGradePicker.style.visibility = 'visible';
                  els.courseGradePicker.setAttribute('aria-hidden', 'false');
                  return;
                }
              }
              if (attempt < 24 && typeof requestAnimationFrame === 'function') {
                courseGradePickerPositionFrame = requestAnimationFrame(run);
              }
            };
            if (typeof requestAnimationFrame === 'function') {
              courseGradePickerPositionFrame = requestAnimationFrame(run);
            } else {
              run();
            }
          }

          function openCourseGradePicker(input) {
            if (!isCourseGradeMode() || !els.courseGradePicker || !(input instanceof HTMLInputElement)) return;
            const studentId = String(input.dataset.studentId || '');
            if (!studentId) return;
            selectStudentForCourseGrade(studentId);
            state.courseGradePickerStudentId = studentId;
            updateCourseGradeActiveStudentHighlight();
            syncCourseGradeOverlay();
            els.courseGradePicker.hidden = false;
            els.courseGradePicker.dataset.positionReady = 'false';
            els.courseGradePicker.style.visibility = 'hidden';
            els.courseGradePicker.style.left = '-10000px';
            els.courseGradePicker.style.top = '-10000px';
            els.courseGradePicker.setAttribute('aria-hidden', 'true');
            els.courseGradePicker.textContent = '';
            const grid = document.createElement('div');
            grid.className = 'grade-picker-grid';
            const appendGradeButton = (value, options = {}) => {
              const button = document.createElement('button');
              button.type = 'button';
              button.textContent = formatCourseGradeDisplayValue(value);
              button.classList.toggle('grade-picker-zero', value === 0);
              button.classList.toggle(
                'active',
                value === null
                  ? state.courseGradeEntries[studentId] === undefined
                  : Number(state.courseGradeEntries[studentId]) === value,
              );
              if (options.className) button.classList.add(options.className);
              if (options.label) {
                button.setAttribute('aria-label', options.label);
                button.title = options.label;
              }
              button.addEventListener('mousedown', event => event.preventDefault());
              button.addEventListener('click', event => {
                event.stopPropagation();
                setCourseGradeEntry(studentId, value, { prompt: true, markCleared: value === null });
                updateCourseGradeInputsForStudent(studentId);
                advanceCourseGradeInput(input, { closePicker: true });
              });
              grid.appendChild(button);
            };
            Array.from({ length: 15 }, (_, index) => 15 - index).forEach(value => appendGradeButton(value));
            appendGradeButton(null, { className: 'grade-picker-clear', label: 'Eintrag leeren' });
            appendGradeButton(0);
            const skipButton = document.createElement('button');
            skipButton.type = 'button';
            skipButton.className = 'grade-picker-skip';
            skipButton.textContent = '⬇️';
            skipButton.setAttribute('aria-label', 'Person auslassen und weiter');
            skipButton.title = 'Person auslassen und weiter';
            skipButton.addEventListener('mousedown', event => event.preventDefault());
            skipButton.addEventListener('click', event => {
              event.stopPropagation();
              skipCourseGradeInput(input);
            });
            grid.appendChild(skipButton);
            els.courseGradePicker.appendChild(grid);
            scheduleCourseGradePickerPosition({ requireStable: true });
          }

          function skipCourseGradeInput(input) {
            if (!(input instanceof HTMLInputElement)) return false;
            const studentId = String(input.dataset.studentId || '');
            markCourseGradeStudentHandled(studentId);
            markCourseGradeStudentSkipped(studentId);
            applyCourseGradeEmptyPlaceholder(input);
            state.courseGradeCompletionPromptArmed = true;
            return advanceCourseGradeInput(input, { closePicker: true });
          }

          function createCourseGradeInput(studentId, label) {
            const sid = String(studentId || '');
            const input = document.createElement('input');
            input.type = 'text';
            input.inputMode = isCourseGradeSchoolDisplay() ? 'text' : 'numeric';
            input.maxLength = 2;
            input.className = 'course-grade-input';
            input.dataset.courseGradeInput = '1';
            input.dataset.studentId = sid;
            input.value = state.courseGradeEntries[sid] === undefined ? '' : formatCourseGradeValue(state.courseGradeEntries[sid]);
            applyCourseGradeEmptyPlaceholder(input);
            input.setAttribute('aria-label', `Bewertung für ${label || sid}`);
            input.addEventListener('mousedown', event => event.stopPropagation());
            input.addEventListener('touchstart', event => event.stopPropagation(), { passive: true });
            input.addEventListener('dragstart', event => event.preventDefault());
            input.addEventListener('focus', () => openCourseGradePicker(input));
            input.addEventListener('click', event => {
              event.stopPropagation();
              if (
                els.courseGradePicker?.hidden
                || String(state.courseGradePickerStudentId || '') !== sid
              ) {
                openCourseGradePicker(input);
              } else {
                scheduleCourseGradePickerPosition();
              }
            });
            input.addEventListener('input', () => {
              const sanitized = sanitizeCourseGradeInputValue(input.value);
              input.value = sanitized;
              const parsed = parseCourseGradeValue(sanitized);
              input.classList.toggle('invalid', !parsed.valid);
              if (parsed.valid) {
                setCourseGradeEntry(sid, sanitized, { armCompletion: true });
                if (!isCourseGradeSchoolDisplay() && parsed.value !== null) {
                  advanceCourseGradeInput(input, { closePicker: true });
                }
              }
            });
            input.addEventListener('change', () => formatCourseGradeInputDisplay(input, { checkCompletion: true }));
            input.addEventListener('blur', () => formatCourseGradeInputDisplay(input, { checkCompletion: true }));
            input.addEventListener('keydown', event => {
              if (event.key === 'Tab' && !event.shiftKey) {
                const inputs = getCourseGradeInputOrder();
                const index = inputs.indexOf(input);
                if (inputs.length && index === inputs.length - 1) {
                  event.preventDefault();
                  focusNextCourseGradeInput(input);
                }
                return;
              }
              if (
                (event.key === 'ArrowDown' || event.key === 'ArrowUp')
                && !event.ctrlKey
                && !event.altKey
                && !event.metaKey
              ) {
                event.preventDefault();
                if (event.key === 'ArrowDown') {
                  skipCourseGradeInput(input);
                } else {
                  focusPreviousCourseGradeInput();
                }
                return;
              }
              if (event.key === 'Enter') {
                event.preventDefault();
                const parsed = parseCourseGradeValue(input.value);
                if (parsed.valid && parsed.value !== null) {
                  formatCourseGradeInputDisplay(input, { checkCompletion: true });
                  advanceCourseGradeInput(input, { closePicker: true });
                } else {
                  formatCourseGradeInputDisplay(input, { checkCompletion: true });
                  openCourseGradePicker(input);
                }
                return;
              }
              if (event.key === 'Escape') {
                hideCourseGradePicker();
                input.blur();
                return;
              }
              if (event.key === 'Delete' || event.key === 'Backspace') {
                if (!input.value) {
                  setCourseGradeEntry(sid, '', { armCompletion: true });
                }
              }
            });
            return input;
          }

          function createCourseGradeHitArea(control, activate) {
            const area = document.createElement('span');
            area.className = 'course-grade-hit-area';
            area.addEventListener('mousedown', event => event.stopPropagation());
            area.addEventListener('touchstart', event => event.stopPropagation(), { passive: true });
            area.addEventListener('dragstart', event => event.preventDefault());
            area.addEventListener('click', event => {
              event.preventDefault();
              event.stopPropagation();
              if (typeof activate === 'function') {
                activate();
              }
            });
            area.appendChild(control);
            return area;
          }

          function createCourseGradeTrigger(studentId, label) {
            const sid = String(studentId || '');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'course-grade-input course-grade-trigger';
            button.dataset.courseGradeTrigger = '1';
            button.dataset.studentId = sid;
            button.textContent = state.courseGradeEntries[sid] === undefined
              ? COURSE_GRADE_EMPTY_PLACEHOLDER
              : formatCourseGradeDisplayValue(state.courseGradeEntries[sid]);
            button.setAttribute('aria-label', `Bewertung für ${label || sid} eingeben`);
            button.title = 'Note eingeben';
            button.addEventListener('mousedown', event => event.stopPropagation());
            button.addEventListener('touchstart', event => event.stopPropagation(), { passive: true });
            button.addEventListener('dragstart', event => event.preventDefault());
            button.addEventListener('click', event => {
              event.preventDefault();
              event.stopPropagation();
              selectStudentForCourseGrade(sid);
              requestCourseGradeConfig(sid);
            });
            return button;
          }

          function applyCourseGradeOccurrenceToggleState(button) {
            if (!(button instanceof HTMLButtonElement)) return;
            const sid = String(button.dataset.studentId || '');
            const checked = isCourseGradeStudentChecked(sid);
            button.setAttribute('aria-pressed', checked ? 'true' : 'false');
            button.classList.toggle('is-checked', checked);
            button.classList.toggle('is-positive-occurrence', isCourseGradePositiveOccurrence());
          }

          function createCourseGradeOccurrenceToggle(studentId, label) {
            const sid = String(studentId || '');
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'course-grade-input course-grade-occurrence-toggle';
            button.dataset.courseGradeOccurrenceToggle = '1';
            button.dataset.studentId = sid;
            const categoryLabel = getCourseGradeOccurrenceCategoryLabel(state.courseGradeOccurrenceCategoryId);
            button.setAttribute('aria-label', `${categoryLabel} für ${label || sid} setzen`);
            button.title = `${categoryLabel} setzen`;
            const indicator = document.createElement('span');
            indicator.className = 'course-grade-occurrence-indicator';
            indicator.setAttribute('aria-hidden', 'true');
            button.append(indicator);
            applyCourseGradeOccurrenceToggleState(button);
            button.addEventListener('mousedown', event => event.stopPropagation());
            button.addEventListener('touchstart', event => event.stopPropagation(), { passive: true });
            button.addEventListener('dragstart', event => event.preventDefault());
            button.addEventListener('click', event => {
              event.preventDefault();
              event.stopPropagation();
              selectStudentForCourseGrade(sid);
              if (toggleCourseGradeOccurrenceEntry(sid)) {
                updateCourseGradeOccurrenceToggleForStudent(sid);
                syncCourseGradeOverlay();
              }
            });
            return button;
          }

          function updateCourseGradeOccurrenceToggleForStudent(studentId) {
            const sid = String(studentId || '');
            document.querySelectorAll("button[data-course-grade-occurrence-toggle='1']").forEach(button => {
              if (String(button.dataset.studentId || '') !== sid) return;
              applyCourseGradeOccurrenceToggleState(button);
            });
          }

          function createCourseGradeControl(studentId, label) {
            if (!isCourseSeatplanMode() || !Number(state.courseContext?.lessonId || 0)) return null;
            if (isCourseGradeOccurrenceMode()) {
              const toggle = createCourseGradeOccurrenceToggle(studentId, label);
              return createCourseGradeHitArea(toggle, () => {
                selectStudentForCourseGrade(String(studentId || ''));
                if (toggleCourseGradeOccurrenceEntry(studentId)) {
                  updateCourseGradeOccurrenceToggleForStudent(studentId);
                  updateCourseSeatplanUi();
                }
              });
            }
            if (isCourseGradeMode()) {
              const input = createCourseGradeInput(studentId, label);
              return createCourseGradeHitArea(input, () => {
                input.focus({ preventScroll: false });
                if (
                  els.courseGradePicker?.hidden
                  || String(state.courseGradePickerStudentId || '') !== String(input.dataset.studentId || '')
                ) {
                  openCourseGradePicker(input);
                }
              });
            }
            const trigger = createCourseGradeTrigger(studentId, label);
            return createCourseGradeHitArea(trigger, () => requestCourseGradeConfig(studentId));
          }

          function buildCourseGradeChanges() {
            const rosterStudentIds = new Set(
              (Array.isArray(state.courseContext?.students) ? state.courseContext.students : [])
                .map(student => String(student?.id || '').trim())
                .filter(Boolean)
            );
            const originalEntries = state.courseGradeOriginalEntries && typeof state.courseGradeOriginalEntries === 'object'
              ? state.courseGradeOriginalEntries
              : {};
            const currentEntries = state.courseGradeEntries && typeof state.courseGradeEntries === 'object'
              ? state.courseGradeEntries
              : {};
            const studentIds = new Set([...Object.keys(originalEntries), ...Object.keys(currentEntries)]);
            const changes = [];
            for (const studentId of studentIds) {
              const sid = String(studentId || '').trim();
              const expectedValue = Object.prototype.hasOwnProperty.call(originalEntries, sid)
                ? Number(originalEntries[sid])
                : null;
              const value = Object.prototype.hasOwnProperty.call(currentEntries, sid)
                ? Number(currentEntries[sid])
                : null;
              if (!sid || !rosterStudentIds.has(sid)) {
                if (expectedValue !== value) {
                  return { valid: false, changes: [] };
                }
                continue;
              }
              const expectedValid = expectedValue === null
                || (Number.isInteger(expectedValue) && expectedValue >= 0 && expectedValue <= 15);
              const valueValid = value === null
                || (Number.isInteger(value) && value >= 0 && value <= 15);
              const numericStudentId = Number(sid);
              if (!numericStudentId || !expectedValid || !valueValid) {
                return { valid: false, changes: [] };
              }
              if (expectedValue === value) {
                continue;
              }
              changes.push({
                studentId: numericStudentId,
                expectedValue,
                value,
              });
            }
            return { valid: true, changes };
          }

          async function requestCourseGradeSave() {
            if (!isCourseSeatplanMode() || !isCourseGradeMode() || state.pendingCourseGradeSaveRequestId) return false;
            const occurrenceMode = isCourseGradeOccurrenceMode();
            if (!occurrenceMode) {
              const invalidInput = getCourseGradeInputOrder().find(input => {
                const parsed = parseCourseGradeValue(input.value);
                input.classList.toggle('invalid', !parsed.valid);
                return !parsed.valid;
              });
              if (invalidInput) {
                invalidInput.focus({ preventScroll: false });
                showMessage('Bitte gültige Noten eingeben.', 'warn');
                return false;
              }
            }
            const courseId = Number(state.courseContext?.courseId || 0);
            const contextToken = normalizeCourseGradeToken(state.courseContext?.contextToken);
            const rosterToken = normalizeCourseGradeToken(state.courseGradeConfig?.rosterToken);
            if (
              !courseId
              || !contextToken
              || !rosterToken
              || !courseGradeConfigMatchesContext(state.courseGradeConfig)
            ) {
              showMessage('Der Notenkontext ist veraltet. Der Entwurf bleibt erhalten; bitte die Noteneingabe neu öffnen.', 'error');
              return false;
            }
            const delta = occurrenceMode ? buildCourseGradeOccurrenceChanges() : buildCourseGradeChanges();
            if (!delta.valid) {
              showMessage(occurrenceMode
                ? 'Der Vorkommnis-Entwurf enthält ungültige oder kursfremde Daten und wurde nicht gespeichert.'
                : 'Der Notenentwurf enthält ungültige oder kursfremde Daten und wurde nicht gespeichert.', 'error');
              return false;
            }
            if (delta.changes.length === 0) {
              closeCourseGradeCompleteDialog();
              showMessage(
                occurrenceMode ? 'Es wurden keine Vorkommnisse geändert.' : 'Es wurden keine Noten geändert.',
                'warn',
                { presentation: 'toast' },
              );
              return false;
            }
            const deletedChanges = occurrenceMode
              ? delta.changes.filter(change => change.expectedChecked === true && change.checked === false)
              : delta.changes.filter(change => change.expectedValue !== null && change.value === null);
            if (deletedChanges.length > 0) {
              const confirmed = await chooseCourseGradeDeletion(deletedChanges, occurrenceMode);
              if (!confirmed) {
                showMessage(occurrenceMode
                  ? 'Speichern abgebrochen. Entfernte Häkchen wurden nicht gelöscht.'
                  : 'Speichern abgebrochen. Leere Felder wurden nicht gelöscht.', 'warn');
                return false;
              }
            }
            const requestId = createRequestId();
            state.pendingCourseGradeSaveRequestId = requestId;
            state.pendingCourseGradeSaveRequest = { requestId, courseId, contextToken, rosterToken };
            updateCourseSeatplanUi();
            window.parent?.postMessage(withModuleFrameNonce({
              type: SEATPLAN_COURSE_GRADE_SAVE_REQUEST_EVENT,
              detail: {
                requestId,
                courseId,
                lessonId: Number(state.courseContext.lessonId || 0),
                lessonDate: String(state.courseContext.lessonDate || ''),
                contextToken,
                rosterToken,
                entryMode: occurrenceMode ? COURSE_GRADE_ENTRY_MODE_OCCURRENCE : COURSE_GRADE_ENTRY_MODE_GRADE,
                occurrenceCategoryId: occurrenceMode ? Number(state.courseGradeOccurrenceCategoryId || 0) : null,
                assessment: { ...state.courseGradeDraft },
                changes: delta.changes,
              }
            }), PARENT_MESSAGE_TARGET);
            return true;
          }

          function handleCourseGradeSaveResult(detail) {
            if (!detail || typeof detail !== 'object') return;
            const requestId = String(detail.requestId || '');
            const courseId = Number(detail.courseId || 0);
            const contextToken = normalizeCourseGradeToken(detail.contextToken);
            const rosterToken = normalizeCourseGradeToken(detail.rosterToken);
            const pending = state.pendingCourseGradeSaveRequest;
            if (
              !pending
              || !requestId
              || requestId !== state.pendingCourseGradeSaveRequestId
              || requestId !== pending.requestId
              || courseId !== pending.courseId
              || contextToken !== pending.contextToken
              || rosterToken !== pending.rosterToken
              || !isCurrentCourseGradeContext(courseId, contextToken)
            ) {
              return;
            }
            state.pendingCourseGradeSaveRequestId = '';
            state.pendingCourseGradeSaveRequest = null;
            updateCourseSeatplanUi();
            if (detail.ok) {
              const pendingModeSwitch = state.pendingCourseGradeModeSwitch;
              state.pendingCourseGradeModeSwitch = null;
              resetCourseGradeMode();
              updateCourseSeatplanUi();
              renderSeats();
              refreshUnseated();
              if (pendingModeSwitch) {
                requestCourseGradeConfig('', {
                  entryMode: pendingModeSwitch.entryMode,
                  occurrenceCategoryId: pendingModeSwitch.occurrenceCategoryId,
                });
                return;
              }
              requestShellChromeCollapsed(false);
              returnToPlanningAfterCourseGradeSave(detail.message || 'Noten im Notenmodul gespeichert.');
              clearCourseRosterForPlanningReturn();
              return;
            }
            state.pendingCourseGradeModeSwitch = null;
            showMessage(detail.message || 'Noten konnten nicht gespeichert werden.', 'error');
          }

          function returnToPlanningAfterCourseGradeSave(message) {
            if (!window.parent || window.parent === window) return;
            window.parent.postMessage(withModuleFrameNonce({
              type: 'classroom:planning-view-request',
              detail: {
                view: 'course',
                source: 'iframe',
                returnNotice: String(message || ''),
              },
            }), PARENT_MESSAGE_TARGET);
          }

          function clearCourseRosterForPlanningReturn() {
            if (!isCourseSeatplanMode()) return;
            state.courseContext = null;
            state.courseSeatPlans = [];
            state.selectedCourseSeatPlanId = '';
            state.courseSeatplanBaseline = '';
            state.pendingCourseSwitchCourseId = 0;
            state.pendingCourseSaveRequestId = '';
            state.pendingCourseSaveRequest = null;
            state.pendingCourseGradeConfigRequestId = '';
            state.pendingCourseGradeConfigRequest = null;
            state.pendingCourseGradeSaveRequestId = '';
            state.pendingCourseGradeSaveRequest = null;
            resetCourseGradeMode();
            gradeRosterSelectedCourseId = 0;
            gradeRosterSelectedCourseName = '';
            state.headers = [];
            state.delim = ',';
            state.csvName = '';
            resetCourseSeatplanForStudents([]);
            closeGradeRosterImportMenu();
            updateCourseSeatplanUi();
          }

          function publishStudentsUpdatedFromSeatplan() {
            if (TUTORIAL_DEMO_MODE || !window.parent || window.parent === window) return;
            const importedAt = Date.now();
            lastStudentsSyncTimestamp = Math.max(lastStudentsSyncTimestamp, importedAt);
            window.parent.postMessage(withModuleFrameNonce({
              type: STUDENTS_UPDATED_EVENT,
              detail: {
                source: STUDENTS_SYNC_SOURCE,
                students: cloneStudentsForSync(state.students),
                performanceFlairCount: Number.isFinite(Number(state.performanceFlairCount))
                  ? (Number(state.performanceFlairCount) >= 2 ? Number(state.performanceFlairCount) : 4)
                  : 4,
                csvName: state.csvName || '',
                headers: Array.isArray(state.headers) ? state.headers.slice() : [],
                delim: typeof state.delim === 'string' ? state.delim : ',',
                importedAt,
              }
            }), PARENT_MESSAGE_TARGET);
          }

          function applySyncedStudents(detail) {
            if (!detail || typeof detail !== 'object') return;
            if (isCourseSeatplanMode()) return;
            const importedAt = Number(detail.importedAt);
            if (Number.isFinite(importedAt) && importedAt <= lastStudentsSyncTimestamp) return;
            lastStudentsSyncTimestamp = Number.isFinite(importedAt) ? importedAt : Date.now();
            revokeGradeStudentPortraitObjectUrls();
            state.students = cloneStudentsForSync(detail.students);
            state.performanceFlairCount = Number.isFinite(Number(detail.performanceFlairCount))
              ? (Number(detail.performanceFlairCount) >= 2 ? Number(detail.performanceFlairCount) : 4)
              : state.performanceFlairCount;
            state.seats = {};
            state.conditions.teacherDistances = {};
            syncGenderConditionActivation();
            if (Array.isArray(detail.headers)) {
              state.headers = detail.headers.slice();
            }
            if (typeof detail.delim === 'string' && detail.delim) {
              state.delim = detail.delim;
            }
            if (typeof detail.csvName === 'string') {
              const label = sanitizeExportFileName(detail.csvName);
              state.csvName = label || state.csvName;
              renderCsvStatus(label || 'Namensliste synchronisiert');
            }
            gradeRosterSelectedCourseId = detail.source === 'grades'
              ? Number(detail.gradeCourseId || 0)
              : 0;
            gradeRosterSelectedCourseName = detail.source === 'grades'
              ? String(detail.gradeCourseName || '').trim()
              : '';
            renderGradeRosterPills();
            refreshUnseated();
            renderSeats();
          }

          function isVisibleTutorialTarget(candidate) {
            if (!(candidate instanceof HTMLElement) || candidate.hidden) return false;
            const rect = candidate.getBoundingClientRect();
            const style = window.getComputedStyle(candidate);
            return rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
          }

          function respondWithTutorialTargetRect(detail) {
            const requestId = String(detail?.requestId || '');
            if (!requestId) return;
            const selectors = Array.isArray(detail?.selectors) ? detail.selectors : [];
            const element = selectors
              .map((selector) => (typeof selector === 'string' && selector ? document.querySelector(selector) : null))
              .find(isVisibleTutorialTarget);
            if (element && detail?.reveal) {
              const bounds = element.getBoundingClientRect();
              if (bounds.top < 0 || bounds.left < 0 || bounds.bottom > window.innerHeight || bounds.right > window.innerWidth) {
                element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
              }
            }
            const rect = element?.getBoundingClientRect();
            window.parent.postMessage(withModuleFrameNonce({
              type: TUTORIAL_TARGET_RECT_RESPONSE_EVENT,
              detail: {
                requestId,
                rect: rect ? {
                  left: rect.left,
                  top: rect.top,
                  width: rect.width,
                  height: rect.height,
                  viewportWidth: window.innerWidth,
                  viewportHeight: window.innerHeight,
                } : null,
              },
            }), PARENT_MESSAGE_TARGET);
          }

          window.addEventListener('message', (event) => {
            if (!window.parent || event.source !== window.parent) return;
            if ((EXPECTED_PARENT_ORIGIN && event.origin !== EXPECTED_PARENT_ORIGIN)) return;
            const data = event?.data;
            if (!data || typeof data !== 'object') return;
            if (!ALLOWED_PARENT_MESSAGE_TYPES.has(data.type)) return;
            if (data.type === TUTORIAL_TARGET_RECT_REQUEST_EVENT) {
              respondWithTutorialTargetRect(data.detail && typeof data.detail === 'object' ? data.detail : {});
              return;
            }
            if (data.type === MODULE_CONTEXT_MENU_DISMISS_EVENT) {
              closeGradeRosterImportMenu();
              return;
            }
            if (data.type === SEATPLAN_SHELL_LAYOUT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              const nextShellCollapsed = detail && detail.collapsed ? 'true' : 'false';
              const shellCollapsedChanged = document.documentElement.dataset.shellCollapsed !== nextShellCollapsed;
              document.documentElement.dataset.shellCollapsed = nextShellCollapsed;
              scheduleCourseGradePickerPosition(shellCollapsedChanged ? { requireStable: true } : {});
              if (detail?.activeTab === 'seatplan') {
                if (!seatplanTabWasActive) {
                  seatplanTabWasActive = true;
                  const preserveCourseGradeMode = preserveCourseGradeModeOnSeatplanActivation;
                  preserveCourseGradeModeOnSeatplanActivation = false;
                  if (isCourseGradeMode() && !preserveCourseGradeMode) {
                    const hadUnsavedChanges = hasCourseGradeUnsavedChanges();
                    const wasOccurrenceMode = isCourseGradeOccurrenceMode();
                    requestShellChromeCollapsed(false);
                    resetCourseGradeMode();
                    updateCourseSeatplanUi();
                    renderSeats();
                    refreshUnseated();
                    if (hadUnsavedChanges) {
                      showMessage(wasOccurrenceMode
                        ? 'Ungespeicherte Vorkommnisse wurden verworfen, da der Sitzplan verlassen wurde.'
                        : 'Ungespeicherte Noteneingabe wurde verworfen, da der Sitzplan verlassen wurde.', 'warn', { presentation: 'toast' });
                    }
                  }
                }
                requestGradeRosterCourses();
                refreshOutdatedCourseRoster();
                requestAnimationFrame(() => {
                  requestAnimationFrame(() => renderGradeRosterPills());
                });
              } else {
                if (seatplanTabWasActive && isCourseGradeMode()) {
                  requestShellChromeCollapsed(false);
                }
                seatplanTabWasActive = false;
              }
              return;
            }
            if (data.type === SEATPLAN_COURSE_CONTEXT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              applyCourseSeatplanContext(detail);
              return;
            }
            if (data.type === GRADES_COURSE_SEATPLAN_SAVE_RESULT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              handleCourseSeatplanSaveResult(detail);
              refreshOutdatedCourseRoster();
              return;
            }
            if (data.type === GRADES_COURSE_GRADE_CONFIG_RESULT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              void handleCourseGradeConfigResult(detail);
              refreshOutdatedCourseRoster();
              return;
            }
            if (data.type === GRADES_COURSE_GRADE_SAVE_RESULT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              handleCourseGradeSaveResult(detail);
              refreshOutdatedCourseRoster();
              return;
            }
            if (data.type === GRADES_GRADE_ROSTER_COURSES_RESULT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              renderGradeRosterImportCourses(detail);
              refreshOutdatedGradeRosterCourses();
              return;
            }
            if (data.type === SEATPLAN_GRADE_ROSTER_COURSES_OUTDATED_EVENT) {
              gradeRosterCoursesOutdated = true;
              refreshOutdatedGradeRosterCourses();
              if (isCourseSeatplanMode()) {
                courseRosterOutdated = true;
                refreshOutdatedCourseRoster();
              }
              return;
            }
            if (data.type === GRADES_GRADE_ROSTER_IMPORT_RESULT_EVENT) {
              const detail = data.detail && typeof data.detail === 'object' ? data.detail : null;
              handleGradeRosterImportResult(detail);
              return;
            }
            if (data.type !== STUDENTS_UPDATED_EVENT) return;
            const detail = data.detail;
            if (!detail || typeof detail !== 'object') return;
            if (detail.source === STUDENTS_SYNC_SOURCE) return;
            applySyncedStudents(detail);
          });

          function fitPreferencesHintText() {
            const hint = els.preferencesGuessHint;
            if (!hint) return;
            const text = String(hint.textContent || '').trim();
            if (!text) {
              hint.style.fontSize = '';
              return;
            }
            if (hint.clientWidth <= 0) return;
            const maxPx = 14;
            const minPx = 8;
            let size = maxPx;
            hint.style.fontSize = `${size}px`;
            while (size > minPx && hint.scrollWidth > hint.clientWidth) {
              size -= 0.5;
              hint.style.fontSize = `${size}px`;
            }
            if (hint.scrollWidth > hint.clientWidth) {
              hint.style.fontSize = `${minPx}px`;
            }
          }
          window.addEventListener('resize', () => {
            fitPreferencesHintText();
            scheduleCourseGradePickerPosition();
          });
          window.addEventListener('scroll', () => scheduleCourseGradePickerPosition(), {
            capture: true,
            passive: true,
          });

          function normalizeGridDimension(value) {
            if (value === undefined || value === null) return null;
            const parsed = Math.floor(Number(value));
            if (!Number.isFinite(parsed)) return null;
            return Math.min(MAX_GRID_SIZE, Math.max(1, parsed));
          }
          function clampGridDimension(value) {
            return normalizeGridDimension(value) ?? 1;
          }
          function getActiveRows(activeSet) {
            const rows = new Set();
            if (activeSet && typeof activeSet.forEach === 'function') {
              activeSet.forEach(id => {
                const row = parseInt(String(id).split('-')[0], 10);
                if (Number.isFinite(row)) rows.add(row);
              });
            }
            return Array.from(rows).sort((a, b) => a - b);
          }
          function activeRowDistance(activeRows, rowA, rowB) {
            if (!Array.isArray(activeRows) || !activeRows.length) return null;
            const idxA = activeRows.indexOf(rowA);
            const idxB = activeRows.indexOf(rowB);
            if (idxA === -1 || idxB === -1) return null;
            return Math.abs(idxA - idxB);
          }

          function seatId(r, c) { return `${r}-${c}` }
          function displayName(s) { return `${s.rufname || s.first || ''} ${s.last || ''}`.trim(); }
          function createSeatNameLines(student, fallbackLabel = '', options = {}) {
            const wrapper = document.createElement('span');
            wrapper.className = 'seat-name-lines';
            const first = String(student?.rufname || student?.first || '').trim();
            const last = String(student?.last || '').trim();
            const fallback = String(fallbackLabel || '').trim();
            const parts = first || last
              ? [first, last].filter(Boolean)
              : (fallback ? [fallback] : []);
            const singleLine = options.singleLine === true;
            if (singleLine) wrapper.classList.add('seat-name-lines-single-line');
            (singleLine ? [parts.join(' ')] : parts).filter(Boolean).forEach(part => {
              const line = document.createElement('span');
              line.className = 'seat-name-line';
              line.textContent = part;
              wrapper.appendChild(line);
            });
            return wrapper;
          }
          function appendTeacherSeatContent(content) {
            content.classList.add('teacher');
            const icon = document.createElement('span');
            icon.className = 'teacher-emoji';
            icon.setAttribute('aria-hidden', 'true');
            icon.textContent = '👑';
            const label = document.createElement('span');
            label.className = 'teacher-label';
            label.textContent = 'Lehrkraft';
            content.append(icon, label);
          }
          function formatStudentLabel(student) {
            if (!student) return '';
            const name = displayName(student);
            return name || `ID ${student.id || ''}`.trim();
          }
          function hasBuddyPreference(student, otherId) {
            if (!student || !otherId) return false;
            return getBuddyList(student).includes(otherId);
          }
          function getBuddyList(student) {
            if (!student || student.prefersAlone) return [];
            return Array.isArray(student.buddies) ? student.buddies : [];
          }
          function buddyCount(student) {
            return getBuddyList(student).length;
          }
          function hasFoePreference(student, otherId) {
            if (!student || !otherId) return false;
            return Array.isArray(student.foes) && student.foes.includes(otherId);
          }
          function genderCode(student) {
            const g = (student?.genderPref || '').trim().toLowerCase();
            return g === 'm' || g === 'w' || g === 'd' ? g : null;
          }
          function normalizeGenderMode(value, fallback = DEFAULT_GENDER_MODE) {
            const mode = String(value || '').trim().toLowerCase();
            return mode === GENDER_MODE_FORCED || mode === GENDER_MODE_IGNORE || mode === GENDER_MODE_MIXED
              ? mode
              : fallback;
          }
          function normalizeGenderMixWeight(value, fallback = DEFAULT_GENDER_MIX_WEIGHT) {
            const parsed = Number.parseInt(value, 10);
            return Number.isInteger(parsed) ? Math.min(5, Math.max(1, parsed)) : fallback;
          }
          function normalizeGenderMixingSliderValue(value, fallback = 0) {
            const parsed = Number.parseInt(value, 10);
            return Number.isInteger(parsed) ? Math.min(6, Math.max(0, parsed)) : fallback;
          }
          function genderMixingSliderValueFromSettings(mode = state.conditions?.genderMode, weight = state.conditions?.genderMixWeight) {
            const normalizedMode = normalizeGenderMode(mode);
            if (normalizedMode === GENDER_MODE_IGNORE) return 0;
            if (normalizedMode === GENDER_MODE_FORCED) return 6;
            return normalizeGenderMixWeight(weight);
          }
          function genderSettingsFromMixingSlider(value) {
            const level = normalizeGenderMixingSliderValue(value);
            if (level === 0) {
              return { genderMode: GENDER_MODE_IGNORE, genderMixWeight: DEFAULT_GENDER_MIX_WEIGHT };
            }
            if (level === 6) {
              return { genderMode: GENDER_MODE_FORCED, genderMixWeight: DEFAULT_GENDER_MIX_WEIGHT };
            }
            return { genderMode: GENDER_MODE_MIXED, genderMixWeight: level };
          }
          function getGenderMixWeightFactor(weight = state.conditions?.genderMixWeight) {
            return GENDER_MIX_WEIGHT_FACTORS[normalizeGenderMixWeight(weight) - 1] || 1;
          }
          function hasGenderAssignments(students = state.students) {
            return Array.isArray(students) && students.some(student => Boolean(genderCode(student)));
          }
          function syncGenderConditionActivation() {
            state.conditions.genderMode = normalizeGenderMode(state.conditions?.genderMode);
            state.conditions.genderMixWeight = normalizeGenderMixWeight(state.conditions?.genderMixWeight);
            state.conditions.genderAlternation = state.conditions.genderMode === GENDER_MODE_FORCED
              && hasGenderAssignments();
          }
          function genderModeLabel(mode = state.conditions?.genderMode) {
            const normalized = normalizeGenderMode(mode);
            if (normalized === GENDER_MODE_FORCED) return 'Zwingend';
            if (normalized === GENDER_MODE_MIXED) return 'Durchmischt';
            return 'Egal';
          }
          function genderMixWeightLabel(weight = state.conditions?.genderMixWeight) {
            const normalized = normalizeGenderMixWeight(weight);
            return ['Niedrig', 'Eher niedrig', 'Mittel', 'Hoch', 'Sehr hoch'][normalized - 1];
          }
          function genderMixingSliderLabel(value) {
            const level = normalizeGenderMixingSliderValue(value);
            if (level === 0) return 'Egal';
            if (level === 6) return 'Zwingend';
            return genderMixWeightLabel(level);
          }
          function normalizeNameForGenderGuess(value) {
            return String(value || '')
              .trim()
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[^a-z]/g, '');
          }
          function guessGenderFromFirstName(firstName) {
            const raw = String(firstName || '').trim();
            if (!raw) return null;
            const candidates = [];
            const full = normalizeNameForGenderGuess(raw);
            if (full) candidates.push(full);
            raw.split(/[\s-]+/).forEach(part => {
              const normalized = normalizeNameForGenderGuess(part);
              if (normalized && !candidates.includes(normalized)) {
                candidates.push(normalized);
              }
            });
            for (let i = 0; i < candidates.length; i++) {
              const guessed = GENDER_GUESS_BY_NAME.get(candidates[i]);
              if (guessed) return guessed;
            }
            return null;
          }
          function applyGenderGuessInPreferences() {
            if (!els.preferencesTableBody) return;
            const studentsById = new Map((state.students || []).map(student => [student.id, student]));
            const allGenderInputs = Array.from(
              els.preferencesTableBody.querySelectorAll('input[data-student-id][data-gender-choice]')
            );
            if (!allGenderInputs.length) {
              if (els.preferencesGuessHint) {
                els.preferencesGuessHint.textContent = 'Keine Lernenden für den Geschlechtervorschlag vorhanden.';
                els.preferencesGuessHint.title = 'Keine Lernenden für den Geschlechtervorschlag vorhanden.';
                fitPreferencesHintText();
              } else {
                showMessage('Keine Lernenden für den Geschlechtervorschlag vorhanden.', 'warn', { presentation: 'toast' });
              }
              return;
            }

            const inputsByStudent = new Map();
            allGenderInputs.forEach(input => {
              const sid = input.dataset.studentId;
              if (!sid) return;
              if (!inputsByStudent.has(sid)) inputsByStudent.set(sid, []);
              inputsByStudent.get(sid).push(input);
            });

            inputsByStudent.forEach((inputs, sid) => {
              if (inputs.some(input => input.checked)) return;
              const student = studentsById.get(sid);
              const guessedGender = guessGenderFromFirstName(student?.first || '');
              if (!guessedGender) return;
              inputs.forEach(input => {
                input.checked = input.dataset.genderChoice === guessedGender;
              });
            });
            const hintText = 'Geschlecht vermutet - bitte überprüfen! Kriterium durch Haken aktiv.';
            if (els.preferencesGuessHint) {
              els.preferencesGuessHint.textContent = hintText;
              els.preferencesGuessHint.title = hintText;
              fitPreferencesHintText();
            } else {
              showMessage(hintText, 'info');
            }
          }
          function resetAllPreferencesInDialog() {
            if (!els.preferencesTableBody) return;
            const studentIds = new Set();
            const selects = Array.from(
              els.preferencesTableBody.querySelectorAll('select[data-student-id][data-pref-type]')
            );
            const checkboxes = Array.from(
              els.preferencesTableBody.querySelectorAll('input[type="checkbox"][data-student-id]')
            );
            selects.forEach(select => {
              if (select.dataset.studentId) {
                studentIds.add(select.dataset.studentId);
              }
              select.value = '';
            });
            checkboxes.forEach(input => {
              if (input.dataset.studentId) {
                studentIds.add(input.dataset.studentId);
              }
              input.checked = false;
            });
            syncGenderMixingSlider(DEFAULT_GENDER_MODE, DEFAULT_GENDER_MIX_WEIGHT);
            studentIds.forEach(studentId => {
              updatePreferenceOptionDisablingForStudent(studentId);
              syncBuddyPreferenceAvailability(studentId);
            });
            const hintText = 'Kriterien zurückgesetzt. Mit Speichern übernehmen.';
            if (els.preferencesGuessHint) {
              els.preferencesGuessHint.textContent = hintText;
              els.preferencesGuessHint.title = hintText;
              fitPreferencesHintText();
            } else {
              showMessage(hintText, 'info');
            }
          }
          function resetGenderAssignmentsInPreferences() {
            if (!els.preferencesTableBody) return;
            const allGenderInputs = Array.from(
              els.preferencesTableBody.querySelectorAll('input[data-student-id][data-gender-choice]')
            );
            if (!allGenderInputs.length) return;
            allGenderInputs.forEach(input => {
              input.checked = false;
            });
            const hintText = 'Geschlecht zurückgesetzt. Mit Speichern übernehmen.';
            if (els.preferencesGuessHint) {
              els.preferencesGuessHint.textContent = hintText;
              els.preferencesGuessHint.title = hintText;
              fitPreferencesHintText();
            } else {
              showMessage(hintText, 'info');
            }
          }
          function updatePreferenceOptionDisablingForStudent(studentId) {
            if (!els.preferencesTableBody || !studentId) return;

            const selects = els.preferencesTableBody.querySelectorAll(
              'select[data-student-id="' + studentId + '"][data-pref-type]'
            );
            if (!selects.length) return;

            const used = new Set();
            selects.forEach(sel => {
              const val = sel.value;
              if (val) {
                used.add(val);
              }
            });
            selects.forEach(sel => {
              const current = sel.value;
              const options = sel.querySelectorAll('option');
              options.forEach(opt => {
                if (!opt.value) {
                  opt.disabled = false;
                  return;
                }
                opt.disabled = used.has(opt.value) && opt.value !== current;
              });
            });
          }

          function syncBuddyPreferenceAvailability(studentId) {
            if (!els.preferencesTableBody || !studentId) return;
            const aloneToggle = els.preferencesTableBody.querySelector(
              `input[data-student-id="${studentId}"][data-preference="alone"]`
            );
            const aloneActive = !!aloneToggle?.checked;
            const buddySelects = els.preferencesTableBody.querySelectorAll(
              `select[data-student-id="${studentId}"][data-pref-type="buddy"]`
            );
            buddySelects.forEach(sel => {
              sel.disabled = aloneActive;
              sel.title = aloneActive ? 'Deaktiviert, weil „alleine“ aktiv ist.' : '';
              const cell = sel.closest('td');
              if (cell) cell.classList.toggle('buddy-disabled', aloneActive);
            });
          }

          function getGenderSettingsFromForm() {
            return genderSettingsFromMixingSlider(els.preferencesGenderMixing?.value);
          }

          function syncGenderMixingSlider(mode = state.conditions?.genderMode, weight = state.conditions?.genderMixWeight) {
            const value = genderMixingSliderValueFromSettings(mode, weight);
            const label = genderMixingSliderLabel(value);
            if (els.preferencesGenderMixing) {
              els.preferencesGenderMixing.value = String(value);
              els.preferencesGenderMixing.setAttribute('aria-valuetext', label);
            }
            if (els.preferencesGenderMixingOutput) {
              els.preferencesGenderMixingOutput.textContent = label;
            }
          }

          function syncGenderSettingsForm() {
            syncGenderMixingSlider();
          }

          function buildSeatPreferencesTable() {
            if (!els.preferencesTableBody) return;
            syncGenderSettingsForm();
            els.preferencesTableBody.innerHTML = '';
            const ordered = state.students.slice().sort((a, b) => {
              const nameA = formatStudentLabel(a).toLowerCase();
              const nameB = formatStudentLabel(b).toLowerCase();
              if (nameA < nameB) return -1;
              if (nameA > nameB) return 1;
              return 0;
            });
            ordered.forEach(student => {
              els.preferencesTableBody.appendChild(createPreferenceRow(student, ordered));
            });
            ordered.forEach(student => {
              updatePreferenceOptionDisablingForStudent(student.id);
              syncBuddyPreferenceAvailability(student.id);
            });
          }
          function createPreferenceRow(student, optionsList) {
            const row = document.createElement('tr');
            const nameCell = document.createElement('th');
            nameCell.scope = 'row';
            nameCell.className = 'name-cell';
            nameCell.textContent = formatStudentLabel(student);
            row.appendChild(nameCell);
            const genderCell = document.createElement('td');
            genderCell.className = 'gender-cell';
            genderCell.appendChild(createGenderGroup(student));
            row.appendChild(genderCell);
            const distanceCell = document.createElement('td');
            distanceCell.className = 'distance-cell';
            distanceCell.appendChild(createFrontCheckbox(student));
            row.appendChild(distanceCell);
            const aloneCell = document.createElement('td');
            aloneCell.className = 'alone-cell';
            aloneCell.appendChild(createAloneCheckbox(student));
            row.appendChild(aloneCell);
            for (let i = 0; i < PREFERENCE_SLOT_COUNT; i++) {
              row.appendChild(createPreferenceCell(student, 'buddy', i, optionsList));
            }
            for (let i = 0; i < PREFERENCE_SLOT_COUNT; i++) {
              row.appendChild(createPreferenceCell(student, 'foe', i, optionsList));
            }
            return row;
          }
          function createFrontCheckbox(student) {
            const label = document.createElement('label');
            label.className = 'front-checkbox';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.tabIndex = -1;
            input.dataset.studentId = student.id;
            input.dataset.distance = 'front';
            const existingMap = getTeacherDistanceMap();
            const existing = existingMap.get(student.id);
            input.checked = Number.isInteger(existing);
            label.appendChild(input);
            return label;
          }
          function createAloneCheckbox(student) {
            const label = document.createElement('label');
            label.className = 'alone-checkbox';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.tabIndex = -1;
            input.dataset.studentId = student.id;
            input.dataset.preference = 'alone';
            input.checked = !!student?.prefersAlone;
            label.appendChild(input);
            return label;
          }
          function createGenderGroup(student) {
            const group = document.createElement('div');
            group.className = 'gender-group';
            const current = (student.genderPref || '').toLowerCase();
            const options = [
              { value: 'm', label: 'm' },
              { value: 'w', label: 'w' },
              { value: 'd', label: 'd' },
            ];
            options.forEach(opt => {
              const label = document.createElement('label');
              label.className = 'gender-choice';
              const input = document.createElement('input');
              input.type = 'checkbox';
              input.tabIndex = -1;
              input.dataset.studentId = student.id;
              input.dataset.genderChoice = opt.value;
              input.checked = current === opt.value;
              const span = document.createElement('span');
              span.textContent = opt.label;
              label.appendChild(input);
              label.appendChild(span);
              group.appendChild(label);
            });
            return group;
          }
          function createPreferenceCell(student, type, slotIndex, optionsList) {
            const cell = document.createElement('td');
            cell.className = type === 'buddy' ? 'buddy-col' : 'foe-col';
            const select = document.createElement('select');
            select.dataset.studentId = student.id;
            select.dataset.prefType = type;
            select.dataset.prefSlot = String(slotIndex);
            const placeholder = document.createElement('option');
            placeholder.value = '';
            placeholder.textContent = 'beliebig';
            select.appendChild(placeholder);
            optionsList.forEach(optionStudent => {
              if (!optionStudent || optionStudent.id === student.id) return;
              const option = document.createElement('option');
              option.value = optionStudent.id;
              option.textContent = formatStudentLabel(optionStudent);
              select.appendChild(option);
            });
            const source = type === 'buddy' ? (student.buddies || []) : (student.foes || []);
            select.value = source[slotIndex] || '';
            const wrap = document.createElement('div');
            wrap.className = 'select-wrap';
            wrap.appendChild(select);
            cell.appendChild(wrap);
            return cell;
          }
          function savePreferencesFromForm() {
            if (!els.preferencesTableBody) return;
            const controls = els.preferencesTableBody.querySelectorAll('select, input[type="checkbox"][data-student-id]');
            const buddyMap = new Map();
            const foeMap = new Map();
            const distanceMap = {};
            const genderMap = {};
            const aloneSet = new Set();
            controls.forEach(control => {
              const sid = control.dataset.studentId;
              if (!sid) return;
              if (control.dataset.distance === 'front') {
                if (control.checked) {
                  distanceMap[sid] = 2;
                }
                return;
              }
              if (control.dataset.preference === 'alone') {
                if (control.checked) {
                  aloneSet.add(sid);
                }
                return;
              }
              if (control.dataset.genderChoice) {
                if (control.checked) {
                  genderMap[sid] = control.dataset.genderChoice;
                }
                return;
              }
              const type = control.dataset.prefType;
              const slot = Number(control.dataset.prefSlot);
              if (!sid || Number.isNaN(slot)) return;
              const map = type === 'foe' ? foeMap : buddyMap;
              if (!map.has(sid)) {
                map.set(sid, Array(PREFERENCE_SLOT_COUNT).fill(''));
              }
              map.get(sid)[slot] = control.value || '';
            });
            const genderSettings = getGenderSettingsFromForm();
            state.conditions.genderMode = genderSettings.genderMode;
            state.conditions.genderMixWeight = genderSettings.genderMixWeight;
            state.students.forEach(student => {
              const buddySlots = buddyMap.get(student.id) || [];
              const foeSlots = foeMap.get(student.id) || [];
              applyPreferenceSlots(student, buddySlots, 'buddy');
              applyPreferenceSlots(student, foeSlots, 'foe');
              student.genderPref = genderMap[student.id] || '';
              student.prefersAlone = aloneSet.has(student.id);
            });
            state.conditions.teacherDistances = distanceMap;
            syncGenderConditionActivation();
            if (state.conditions.genderMode !== GENDER_MODE_IGNORE && hasGenderAssignments()) {
              const missingGenderStudents = state.students.filter(student => !genderMap[student.id]);
              if (missingGenderStudents.length > 0) {
                const names = missingGenderStudents
                  .map(student => formatStudentLabel(student))
                  .filter(Boolean);
                const preview = names.slice(0, 5).join(', ');
                const suffix = names.length > 5 ? ` (+${names.length - 5} weitere)` : '';
                showMessage(
                  `„${genderModeLabel()}“ ist aktiv, aber bei ${missingGenderStudents.length} Lernenden ist noch kein Geschlecht zugeordnet (${preview}${suffix}).`,
                  'info',
                  { enqueue: true }
                );
              }
            }

            markOptimalScoreStale();
            updateSidebarScore();
            return findBuddyFoeConflicts(state.students);
          }
          function applyPreferenceSlots(student, slots, variant) {
            const entries = [];
            const seen = new Set();
            slots.forEach(value => {
              if (!value || value === student.id || seen.has(value)) return;
              seen.add(value);
              entries.push(value);
            });
            if (variant === 'buddy') {
              student.buddies = entries;
            } else {
              student.foes = entries;
            }
          }
          function findBuddyFoeConflicts(students) {
            if (!Array.isArray(students)) return [];
            const byId = new Map();
            students.forEach(s => {
              if (s && s.id) byId.set(s.id, s);
            });
            const conflicts = [];
            students.forEach(student => {
              if (!student || student.prefersAlone) return;
              const buddies = getBuddyList(student);
              if (!buddies.length) return;
              buddies.forEach(otherId => {
                if (!otherId) return;
                const other = byId.get(otherId);
                if (!other || !Array.isArray(other.foes)) return;
                if (other.foes.includes(student.id)) {
                  conflicts.push({ buddyOwner: student, foeOwner: other });
                }
              });
            });
            return conflicts;
          }
          function isSeatWithinBounds(id, rows, cols) {
            if (!id) return false;
            const [rStr, cStr] = id.split('-');
            const r = parseInt(rStr, 10);
            const c = parseInt(cStr, 10);
            if (!Number.isFinite(r) || !Number.isFinite(c)) return false;
            return r >= 1 && r <= rows && c >= 1 && c <= cols;
          }
          function sanitizeSeatIdWithinLimit(id, maxRows = MAX_GRID_SIZE, maxCols = MAX_GRID_SIZE) {
            if (typeof id !== 'string') return null;
            const [rStr, cStr] = id.split('-');
            const r = parseInt(rStr, 10);
            const c = parseInt(cStr, 10);
            if (!Number.isFinite(r) || !Number.isFinite(c)) return null;
            if (r < 1 || r > maxRows || c < 1 || c > maxCols) return null;
            return seatId(r, c);
          }
          function enforceGridBounds() {
            const rows = clampGridDimension(state.gridRows);
            const cols = clampGridDimension(state.gridCols);
            state.gridRows = rows;
            state.gridCols = cols;
            const filterSet = (set) => {
              const next = new Set();
              set.forEach(id => {
                if (isSeatWithinBounds(id, rows, cols)) next.add(id);
              });
              return next;
            };
            state.activeSeats = filterSet(state.activeSeats);
            const trimmedSeats = {};
            Object.entries(state.seats).forEach(([id, val]) => {
              if (isSeatWithinBounds(id, rows, cols)) {
                trimmedSeats[id] = val ?? null;
              }
            });
            state.seats = trimmedSeats;
          }
          function sanitizePlanLabel(raw) {
            if (raw === undefined || raw === null) return '';
            const normalized = String(raw).trim();
            if (!normalized) return '';
            const stripped = normalized
              .replace(/jahrgang\.?/gi, '')
              .replace(/klasse\.?/gi, '')
              .replace(/\s+/g, ' ')
              .trim();
            return stripped;
          }
          function extractPlanLabelFromRows(rows) {
            if (!Array.isArray(rows) || rows.length < 2) return '';
            const secondRow = rows[1];
            if (!Array.isArray(secondRow) || !secondRow.length) return '';
            return sanitizePlanLabel(secondRow[0]);
          }

          function applyPerspectiveView() {
            const flipped = !!state.perspectiveFlipped;
            if (els.grid) {
              els.grid.classList.toggle('perspective-flipped', flipped);
            }
            if (els.flipPerspective) {
              els.flipPerspective.setAttribute('aria-pressed', flipped ? 'true' : 'false');
              els.flipPerspective.title = flipped
                ? 'Sitzplan wieder aus Sicht der Vorderseite anzeigen'
                : 'Sitzplan horizontal spiegeln';
            }
          }

          function getTeacherDistanceMap() {
            const raw = state.conditions?.teacherDistances;
            const map = new Map();
            if (Array.isArray(raw)) {
              raw.forEach(entry => {
                if (!entry || typeof entry !== 'object') return;
                const sid = typeof entry.studentId === 'string' ? entry.studentId.trim() : '';
                const dist = parseInt(entry.maxDistance, 10);
                if (sid && Number.isInteger(dist) && dist >= 0) {
                  const normalized = dist <= 0 ? 2 : dist;
                  map.set(sid, normalized);
                }
              });
            } else if (raw && typeof raw === 'object') {
              Object.entries(raw).forEach(([sid, distVal]) => {
                const sidNorm = typeof sid === 'string' ? sid.trim() : '';
                const dist = parseInt(distVal, 10);
                if (sidNorm && Number.isInteger(dist) && dist >= 0) {
                  const normalized = dist <= 0 ? 2 : dist;
                  map.set(sidNorm, normalized);
                }
              });
            }
            return map;
          }

          function createPlanSnapshot() {
            if (!state.activeSeats.size) {
              showMessage('Keine aktiven Sitzplätze vorhanden.', 'warn', { presentation: 'toast' });
              return null;
            }
            const activeIds = Array.from(state.activeSeats);
            const seatSnapshot = {};
            activeIds.forEach(id => {
              seatSnapshot[id] = state.seats[id] || null;
            });
            const teacherDistances = Array.from(getTeacherDistanceMap().entries()).map(([studentId, maxDistance]) => ({ studentId, maxDistance }));
            const mergedPairs = Array.from(state.mergedPairs || []).map(key => {
              const parts = (key || '').split('|');
              return parts.length === 2 ? parts : null;
            }).filter(Boolean);
            return {
              version: 1,
              generatedAt: new Date().toISOString(),
              grid: { rows: state.gridRows, cols: state.gridCols },
              activeSeats: activeIds,
              seats: seatSnapshot,
              mergedPairs,
              students: state.students,
              headers: state.headers,
              delim: state.delim,
              csvName: state.csvName || '',
              conditions: {
                teacherDistances: teacherDistances.map(entry => {
                  if (!entry) return null;
                  return {
                    studentId: entry.studentId || '',
                    maxDistance: entry.maxDistance ?? null,
                  };
                }),
                genderAlternation: !!state.conditions?.genderAlternation,
                genderMode: normalizeGenderMode(state.conditions?.genderMode),
                genderMixWeight: normalizeGenderMixWeight(state.conditions?.genderMixWeight),
              },
              mergeSettings: {
                toggleValue: state.mergeToggleValue || 'zulässig',
                mode: state.mergeMode || 'allow',
                symbolsHidden: !!state.mergeSymbolsHidden,
              },
              seatScoresHidden: !!state.seatScoresHidden,
            };
          }

          function sanitizeExportFileName(name) {
            const raw = typeof name === 'string' ? name : '';
            const trimmed = raw.trim();
            const safe = trimmed.replace(/[\\\/:*?"<>|]/g, '-');
            return safe || 'Sitzplan';
          }

          function getDefaultPlanBaseName() {
            return state.csvName ? `${state.csvName} (Sitzplan)` : 'Sitzplan';
          }

          function getSuggestedPlanFileName() {
            return sanitizeExportFileName(getDefaultPlanBaseName());
          }

          function ensureJsonFilename(name) {
            const normalized = (typeof name === 'string' ? name : '').trim() || 'Sitzplan';
            return normalized.toLowerCase().endsWith('.json') ? normalized : `${normalized}.json`;
          }

          async function savePlanWithPicker(blob, filename) {
            const finalName = ensureJsonFilename(filename);
            const canUsePicker = typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function';
            if (!canUsePicker) return 'fallback';
            try {
              const handle = await window.showSaveFilePicker({
                suggestedName: finalName,
                startIn: state.lastDirectoryHandle || 'downloads',
                types: [{
                  description: 'Sitzplan JSON',
                  accept: { 'application/json': ['.json'] }
                }],
              });
              const writable = await handle.createWritable();
              await writable.write(blob);
              await writable.close();
              state.lastDirectoryHandle = handle || state.lastDirectoryHandle;
              return 'saved';
            } catch (err) {
              if (err && err.name === 'AbortError') {
                return 'aborted';
              }
              console.warn('Fallback auf Download, Speichern via Picker fehlgeschlagen:', err);
              return 'fallback';
            }
          }

          function triggerBlobDownload(blob, filename, options = {}) {
            const {
              defaultName = 'download',
              forceJsonExtension = false,
              iosDelay = 4000,
              defaultDelay = 1200,
              onErrorMessage = null,
            } = options;
            const normalizedName = (typeof filename === 'string' ? filename : '').trim() || defaultName;
            const finalName = forceJsonExtension ? ensureJsonFilename(normalizedName) : normalizedName;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            link.rel = 'noopener';
            link.style.display = 'none';
            const parent = document.body || document.documentElement;
            if (parent) {
              parent.appendChild(link);
            }
            try {
              if (typeof link.click === 'function') {
                link.click();
              } else {
                const evt = new MouseEvent('click', { bubbles: true, cancelable: true, view: window });
                link.dispatchEvent(evt);
              }
            } catch (err) {
              if (onErrorMessage) {
                console.warn(onErrorMessage, err);
              } else {
                console.warn('Download konnte nicht gestartet werden:', err);
              }
            }
            const cleanup = () => {
              if (link.parentNode) {
                link.remove();
              }
              URL.revokeObjectURL(url);
            };
            const delay = isIOSDevice ? iosDelay : defaultDelay;
            setTimeout(cleanup, delay);
          }

          function triggerPlanDownload(blob, filename) {
            triggerBlobDownload(blob, filename, {
              defaultName: 'Gruppen',
              forceJsonExtension: true,
              iosDelay: 4000,
              defaultDelay: 1200,
            });
          }

          function closeExportFileNameDialog(returnValue = '') {
            if (!els.exportFileNameDialog) return;
            if (typeof els.exportFileNameDialog.close === 'function' && els.exportFileNameDialog.open) {
              els.exportFileNameDialog.close(returnValue);
            }
            els.exportFileNameDialog.removeAttribute('open');
          }

          function chooseExportFileName(defaultName) {
            const dialog = els.exportFileNameDialog;
            const input = els.exportFileNameDialogInput;
            if (!dialog || !input) {
              showMessage('Der Dialog für den Dateinamen steht nicht zur Verfügung.', 'error');
              return Promise.resolve(null);
            }
            input.value = String(defaultName || 'Sitzplan');
            return new Promise(resolve => {
              let settled = false;
              const finish = (value) => {
                if (settled) return;
                settled = true;
                cleanup();
                closeExportFileNameDialog(value === null ? '' : 'save');
                resolve(value);
              };
              const onCancel = event => {
                event.preventDefault();
                finish(null);
              };
              const onConfirm = () => finish(input.value);
              const onClose = () => finish(null);
              const cleanup = () => {
                dialog.removeEventListener('cancel', onCancel);
                dialog.removeEventListener('close', onClose);
                els.exportFileNameDialogCancel?.removeEventListener('click', onCancel);
                els.exportFileNameDialogConfirm?.removeEventListener('click', onConfirm);
              };
              dialog.addEventListener('cancel', onCancel);
              dialog.addEventListener('close', onClose);
              els.exportFileNameDialogCancel?.addEventListener('click', onCancel);
              els.exportFileNameDialogConfirm?.addEventListener('click', onConfirm);
              if (typeof dialog.showModal === 'function') {
                if (!dialog.open) dialog.showModal();
              } else {
                dialog.setAttribute('open', 'open');
              }
              const focusInput = () => {
                input.focus({ preventScroll: true });
                input.select();
              };
              if (typeof queueMicrotask === 'function') queueMicrotask(focusInput);
              else setTimeout(focusInput, 0);
            });
          }

          function downloadCsvTemplate() {
            const blob = new Blob([TEMPLATE_CSV_CONTENT], { type: 'text/csv;charset=utf-8;' });
            triggerBlobDownload(blob, TEMPLATE_CSV_NAME, {
              defaultName: TEMPLATE_CSV_NAME,
              forceJsonExtension: false,
              iosDelay: 6000,
              defaultDelay: 2500,
              onErrorMessage: 'CSV-Download konnte nicht gestartet werden:',
            });
          }

          async function downloadSeatPlan() {
            const snapshot = createPlanSnapshot();
            if (!snapshot) return;
            const defaultName = getSuggestedPlanFileName();
            let nameInput = defaultName;
            if (!isIOSDevice) {
              const desiredName = await chooseExportFileName(defaultName);
              if (desiredName === null) return;
              nameInput = desiredName || '';
            }
            const safeName = sanitizeExportFileName(nameInput);
            const prettyJson = JSON.stringify(snapshot, null, 2);
            const blob = new Blob([prettyJson], { type: 'application/json' });
            const saveStatus = await savePlanWithPicker(blob, safeName);
            if (saveStatus === 'aborted') {
              return;
            }
            if (saveStatus === 'fallback') {
              triggerPlanDownload(blob, safeName);
            }
            showMessage('Man kann den Sitzplan NICHT durch Anklicken der eben erstellten Datenbankdatei öffnen.\n\nStattdessen muss man die Datenbankdatei hier im Sitzplangenerator über „Sitzplan laden“ auswählen oder sie irgendwo in den Sitzplangenerator ziehen.', 'info');
            markPlanSavedAction();
          }

          function createSeatPlanPrintGrid() {
            const grid = document.createElement('div');
            grid.className = 'grid seatplan-print-grid';
            grid.classList.toggle('perspective-flipped', state.perspectiveFlipped);
            grid.setAttribute('aria-label', 'Sitzraster');
            grid.style.gridTemplateColumns = `repeat(${state.gridCols}, var(--seat-min-width))`;
            grid.style.gridTemplateRows = `repeat(${state.gridRows}, var(--seat-min-height))`;
            const students = new Map(state.students.filter(Boolean).map(student => [student.id, student]));
            for (let row = 1; row <= state.gridRows; row += 1) {
              for (let column = 1; column <= state.gridCols; column += 1) {
                const id = seatId(row, column);
                const seat = document.createElement('div');
                seat.className = 'seat';
                seat.dataset.seat = id;
                seat.classList.toggle('active', state.activeSeats.has(id));
                const occupant = state.seats[id];
                const student = students.get(occupant);
                if (occupant === 'TEACHER' || student) {
                  const name = document.createElement('div');
                  name.className = 'name';
                  const content = document.createElement('div');
                  content.className = 'seat-content';
                  if (occupant === 'TEACHER') {
                    seat.classList.add('teacher-seat');
                    appendTeacherSeatContent(content);
                  } else {
                    content.append(createSeatNameLines(student));
                  }
                  name.append(content);
                  seat.append(name);
                }
                grid.append(seat);
              }
            }
            for (const key of state.mergedPairs) {
              const table = getMergedTableDescriptor(key.split('|')[0]);
              if (!table) continue;
              const first = getSeatCoordinates(table.anchorId);
              const last = getSeatCoordinates(table.partnerId);
              const underlay = document.createElement('div');
              underlay.className = 'merge-underlay';
              underlay.setAttribute('aria-hidden', 'true');
              underlay.style.gridArea = `${first.row} / ${first.column} / ${last.row + 1} / ${last.column + 1}`;
              grid.append(underlay);
            }
            return grid;
          }

          function openSeatPlanPrintPreview() {
            if (els.printPreviewDialog.open) return;
            const grid = createSeatPlanPrintGrid();
            els.printPreviewTitle.textContent = getSuggestedPlanFileName();
            els.printPreviewGrid.replaceChildren(grid);
            els.printPreviewDialog.showModal();
            fitSeatTileText(grid);
            els.printPreviewDialog.querySelector('.seatplan-print-scroll').scrollTo(0, 0);
          }

          function prepareSeatPlanPrint() {
            const preview = els.printPreviewGrid.firstElementChild;
            const grid = preview ? preview.cloneNode(true) : createSeatPlanPrintGrid();
            const fit = els.printOutputGrid;
            const scaleContainer = fit.firstElementChild;
            els.printOutputTitle.textContent = preview ? els.printPreviewTitle.textContent : getSuggestedPlanFileName();
            scaleContainer.replaceChildren(grid);
            els.printOutput.hidden = false;
            if (!preview) fitSeatTileText(grid);

            const width = grid.offsetWidth;
            const height = grid.offsetHeight;
            const availableHeight = els.printOutput.clientHeight - fit.offsetTop;
            const scale = Math.min(1, els.printOutput.clientWidth / width, availableHeight / height);
            scaleContainer.style.setProperty('--seatplan-print-scale', String(scale));
            fit.style.width = `${width * scale}px`;
            fit.style.height = `${height * scale}px`;
          }

          function clearSeatPlanPrint() {
            els.printOutput.hidden = true;
            els.printOutputTitle.textContent = '';
            els.printOutputGrid.firstElementChild.replaceChildren();
          }

          function printSeatPlan() {
            if (typeof window.print !== 'function') {
              showMessage('Drucken wird vom Browser nicht unterstützt.', 'warn', { presentation: 'toast' });
              return;
            }
            try {
              prepareSeatPlanPrint();
              window.print();
            } catch {
              clearSeatPlanPrint();
              showMessage('Der Druckdialog konnte nicht geöffnet werden.', 'warn', { presentation: 'toast' });
            }
          }

          function applyPlanData(data) {
            if (!data || typeof data !== 'object') throw new Error('Ungültiges Plan-Format.');
            const incomingStudents = Array.isArray(data.students) ? data.students : [];
            const incomingSeats = data.seats && typeof data.seats === 'object' ? data.seats : {};
            const incomingActive = Array.isArray(data.activeSeats) ? data.activeSeats.filter(Boolean) : [];
            const incomingMerged = Array.isArray(data.mergedPairs) ? data.mergedPairs : [];
            const incomingCsvName = typeof data.csvName === 'string' ? data.csvName : '';
            const seatAssignments = new Map();
            const seatIds = new Set();
            const registerSeat = (rawId) => {
              const normalized = sanitizeSeatIdWithinLimit(rawId);
              if (!normalized) return null;
              seatIds.add(normalized);
              return normalized;
            };
            incomingActive.forEach(registerSeat);
            Object.entries(incomingSeats).forEach(([id, val]) => {
              const normalized = registerSeat(id);
              if (normalized) seatAssignments.set(normalized, val);
            });
            if (!seatIds.size) throw new Error('Plan enthält keine Sitzplätze.');
            const maxFromIds = (idx) => {
              let max = 1;
              seatIds.forEach(id => {
                const parts = id.split('-').map(Number);
                const val = parts[idx];
                if (Number.isFinite(val) && val > max) max = val;
              });
              return max;
            };
            const planRows = normalizeGridDimension(data.grid?.rows);
            const planCols = normalizeGridDimension(data.grid?.cols);
            const requiredRows = maxFromIds(0);
            const requiredCols = maxFromIds(1);
            const currentRows = clampGridDimension(state.gridRows);
            const currentCols = clampGridDimension(state.gridCols);
            state.gridRows = planRows !== null
              ? clampGridDimension(Math.max(planRows, requiredRows))
              : clampGridDimension(Math.max(currentRows, requiredRows));
            state.gridCols = planCols !== null
              ? clampGridDimension(Math.max(planCols, requiredCols))
              : clampGridDimension(Math.max(currentCols, requiredCols));
            state.students = incomingStudents.map(student => {
              if (!student || typeof student !== 'object') return student;
              if (!Array.isArray(student.buddies)) student.buddies = [];
              if (!Array.isArray(student.foes)) student.foes = [];
              student.prefersAlone = Boolean(student.prefersAlone);
              return student;
            });
            state.headers = Array.isArray(data.headers) ? data.headers : [];
            state.delim = typeof data.delim === 'string' ? data.delim : ',';
            state.csvName = incomingCsvName || '';
            const incomingConditions = data.conditions && typeof data.conditions === 'object' ? data.conditions : {};
            const hasIncomingGenderMode = Object.prototype.hasOwnProperty.call(incomingConditions, 'genderMode');
            state.conditions.genderMode = hasIncomingGenderMode
              ? normalizeGenderMode(incomingConditions.genderMode)
              : (incomingConditions.genderAlternation === true ? GENDER_MODE_FORCED : GENDER_MODE_IGNORE);
            state.conditions.genderMixWeight = normalizeGenderMixWeight(incomingConditions.genderMixWeight);
            const incomingTeacherRaw = incomingConditions.teacherDistances;
            const incomingTeacherDists = Array.isArray(incomingTeacherRaw)
              ? incomingTeacherRaw
              : (incomingTeacherRaw && typeof incomingTeacherRaw === 'object'
                ? Object.entries(incomingTeacherRaw).map(([studentId, maxDistance]) => ({ studentId, maxDistance }))
                : []);
            state.activeSeats = new Set(seatIds);
            const restoredMerges = new Set();
            incomingMerged.forEach(entry => {
              let a = null; let b = null;
              if (Array.isArray(entry)) {
                [a, b] = entry;
              } else if (typeof entry === 'string') {
                const parts = entry.split('|');
                if (parts.length === 2) { [a, b] = parts; }
              }
              const aNorm = sanitizeSeatIdWithinLimit(a);
              const bNorm = sanitizeSeatIdWithinLimit(b);
              if (!aNorm || !bNorm) return;
              if (!seatIds.has(aNorm) || !seatIds.has(bNorm)) return;
              const key = pairKey(aNorm, bNorm);
              if (key) restoredMerges.add(key);
            });
            state.mergedPairs = restoredMerges;
            state.seats = {};
            seatIds.forEach(id => {
              state.seats[id] = seatAssignments.has(id) ? (seatAssignments.get(id) || null) : null;
            });
            const teacherSeatIds = Object.entries(state.seats).filter(([, v]) => v === 'TEACHER').map(([id]) => id);
            removeMergesInvolving(teacherSeatIds);
            const restored = {};
            incomingTeacherDists.forEach(entry => {
              if (entry && typeof entry === 'object') {
                const sId = typeof entry.studentId === 'string' ? entry.studentId.trim() : '';
                const dist = parseInt(entry.maxDistance, 10);
                if (sId && Number.isInteger(dist) && dist >= 0 && state.students.some(s => s.id === sId)) {
                  const capped = Math.min(dist, clampGridDimension(state.gridRows));
                  const normalized = capped <= 0 ? 2 : capped;
                  restored[sId] = normalized;
                }
              }
            });
            state.conditions.teacherDistances = restored;
            syncGenderConditionActivation();
            const incomingMergeSettings = data.mergeSettings && typeof data.mergeSettings === 'object'
              ? data.mergeSettings
              : {};
            let mergeToggleValue = normalizeMergeToggleValue(
              typeof incomingMergeSettings.toggleValue === 'string' ? incomingMergeSettings.toggleValue : null
            );
            if (!incomingMergeSettings.toggleValue) {
              if (incomingMergeSettings.mode === 'forbid') {
                mergeToggleValue = 'nicht-zulässig';
              } else if (incomingMergeSettings.symbolsHidden) {
                mergeToggleValue = 'both';
              }
            }
            state.mergeToggleValue = mergeToggleValue;
            state.mergeMode = mergeToggleValue === 'nicht-zulässig' ? 'forbid' : 'allow';
            state.mergeSymbolsHidden = mergeToggleValue === 'both';
            if (state.mergeMode === 'forbid') {
              state.mergedPairs = new Set();
            }
            const incomingSeatScoresHidden = (data?.ui && typeof data.ui === 'object')
              ? data.ui.seatScoresHidden
              : data.seatScoresHidden;
            state.seatScoresHidden = Boolean(incomingSeatScoresHidden);
            enforceGridBounds();
            buildGrid();
            applySeatScoreVisibility();
            syncSeatScoreToggleButton();
            refreshUnseated();
            setMergeModeFromToggle(state.mergeToggleValue);
          }

          async function importPlanFromFile(file, handle) {
            if (!file) return;
            assertFileSizeAtMost(file, FILE_LIMITS.JSON_BYTES, 'JSON-Datei');
            const rawText = await file.text();
            const text = stripJsonWarning(rawText);
            assertJsonNestingAtMost(text);
            let data;
            try {
              data = JSON.parse(text);
            } catch (err) {
              throw new Error('Datei ist kein gültiges JSON.');
            }
            if (handle) {
              state.lastDirectoryHandle = handle;
            }
            if (isCourseSeatplanMode()) {
              applyCoursePlanData(data, getCourseSeatplanStudents());
              updateCourseSeatplanUi();
              return;
            }
            applyPlanData(data);
          }

          function dataTransferHasFiles(dt) {
            if (!dt) return false;
            if (dt.files && dt.files.length > 0) return true;
            const types = dt.types;
            if (!types) return false;
            if (typeof types.includes === 'function') return types.includes('Files');
            if (typeof types.contains === 'function') return types.contains('Files');
            return Array.from(types).includes('Files');
          }

          function isCsvFile(file) {
            if (!file) return false;
            const name = String(file.name || '').toLowerCase();
            const type = String(file.type || '').toLowerCase();
            return name.endsWith('.csv')
              || type.includes('text/csv')
              || type.includes('application/csv')
              || type.includes('application/vnd.ms-excel');
          }

          function isJsonFile(file) {
            if (!file) return false;
            const name = String(file.name || '').toLowerCase();
            const type = String(file.type || '').toLowerCase();
            return name.endsWith('.json')
              || type.includes('application/json')
              || type.includes('text/json');
          }

          async function importCsvFromFile(file) {
            if (!file) return;
            if (isCourseSeatplanMode()) {
              updateCourseSeatplanUi();
              showMessage('Die Namensliste kommt in diesem Kurs-Sitzplan aus dem Notenmodul.', 'info', { presentation: 'toast' });
              return;
            }
            assertFileSizeAtMost(file, FILE_LIMITS.CSV_BYTES, 'CSV-Datei');
            renderCsvStatus(file.name);
            const text = await file.text();
            let rows = parseCSV(text);
            if (!rows.length) {
              showMessage('Keine Daten gefunden.', 'warn', { presentation: 'toast' });
              return;
            }
            const isSeparatorRow = (row) => {
              if (!Array.isArray(row)) return false;
              const normalized = row
                .map(val => String(val ?? '').trim())
                .join('')
                .toLowerCase();
              return /^sep\s*=/.test(normalized);
            };
            rows = rows.filter(row => !isSeparatorRow(row));
            if (!rows.length) {
              showMessage('Keine Daten gefunden.', 'warn', { presentation: 'toast' });
              return;
            }
            state.csvName = extractPlanLabelFromRows(rows) || '';
            const firstNonEmptyIdx = rows.findIndex(r => Array.isArray(r) && r.some(x => String(x || '').trim() !== ''));
            if (firstNonEmptyIdx === -1) {
              showMessage('Nur leere Zeilen gefunden.', 'warn', { presentation: 'toast' });
              return;
            }
            const headers = rows[firstNonEmptyIdx] || [];
            const dataStartIdx = firstNonEmptyIdx + 1;
            const dataRows = rows.slice(dataStartIdx);
            state.headers = headers;
            state.performanceFlairCount = 4;
            state.students = readStudents(dataRows, headers);
            state.seats = {};
            state.conditions.teacherDistances = {};
            state.conditions.genderMode = DEFAULT_GENDER_MODE;
            state.conditions.genderMixWeight = DEFAULT_GENDER_MIX_WEIGHT;
            syncGenderConditionActivation();
            refreshUnseated();
            renderSeats();
            publishStudentsUpdatedFromSeatplan();
            const importedCount = state.students.length;
            const importedLabel = importedCount === 1 ? 'Name' : 'Namen';
            showMessage(`${importedCount} ${importedLabel} importiert.`, 'success', { presentation: 'toast' });
          }

          function createStudentNode(s) {
            const tpl = document.querySelector('body > template#student-tpl') || document.getElementById('student-tpl');
            if (!tpl || !tpl.content || !tpl.content.firstElementChild) {
              const fallback = document.createElement('div');
              fallback.className = 'student';
              fallback.dataset.sid = s.id;
              fallback.textContent = displayName(s);
              return fallback;
            }
            const node = tpl.content.firstElementChild.cloneNode(true);
            node.dataset.sid = s.id;
            const label = displayName(s);
            node.querySelector('.name').textContent = label;
            node.querySelector('.tag')?.remove();
            addDragHandlers(node);
            enableTouchDragSource(node, () => {
              return {
                type: 'assignment',
                studentId: s.id,
                fromSeat: null,
                label: displayName(s) || s.id
              };
            });
            return node;
          }

          function refreshUnseated() {
            if (!els.unseated) return;
            els.unseated.innerHTML = '';
            const seatedIds = new Set(Object.values(state.seats).filter(Boolean));
            const unassigned = state.students
              .filter(s => !seatedIds.has(s.id))
              .slice()
              .sort((a, b) => formatStudentLabel(a).localeCompare(formatStudentLabel(b), 'de'));
            unassigned.forEach(s => {
              els.unseated.appendChild(createStudentNode(s));
            });
            const teacherSeated = Object.values(state.seats).some(v => v === 'TEACHER');
            if (els.teacherCard) {
              els.teacherCard.style.display = teacherSeated ? 'none' : '';
              els.teacherCard.dataset.sid = 'TEACHER';
              addDragHandlers(els.teacherCard);
              enableTouchDragSource(els.teacherCard, () => ({
                type: 'assignment',
                studentId: 'TEACHER',
                fromSeat: null,
                label: 'Lehrkraft'
              }));
            }
          }

          function applySeatPattern(ids, label) {
            const unique = Array.from(new Set((ids || []).filter(Boolean)));
            if (!unique.length) {
              showMessage(
                label ? `Es konnten keine Plätze für das Muster ${label} aktiviert werden.` : 'Es konnten keine Plätze aktiviert werden.',
                'warn',
                { presentation: 'toast' }
              );
              return;
            }
            state.activeSeats = new Set(unique);
            state.mergedPairs = new Set();
            const nextSeats = {};
            unique.forEach(id => {
              nextSeats[id] = Object.prototype.hasOwnProperty.call(state.seats, id) ? state.seats[id] : null;
            });
            state.seats = nextSeats;
            buildGrid();
            refreshUnseated();
          }

          function activatePiPattern() {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            if (!state.gridRows || !state.gridCols) {
              showMessage('Das Raster enthält keine Plätze.', 'warn', { presentation: 'toast' });
              return;
            }
            const n = Math.max(1, Math.ceil(state.students.length * 0.333) + 1);
            if (state.gridRows < n) { state.gridRows = clampGridDimension(n); }
            if (state.gridCols < n) { state.gridCols = clampGridDimension(n); }
            const maxCols = state.gridCols;
            const maxRows = state.gridRows;
            const ids = [];
            const seen = new Set();
            const pushSeat = (row, col) => {
              if (row < 1 || row > maxRows || col < 1 || col > maxCols) return false;
              const id = seatId(row, col);
              if (seen.has(id)) return false;
              seen.add(id);
              ids.push(id);
              return ids.length < n;
            };
            for (let c = 1; c <= n; c++) {
              pushSeat(1, c);
            }
            for (let r = 1; r <= n; r++) {
              pushSeat(r, 1);
            }
            for (let r = 1; r <= n; r++) {
              pushSeat(r, n);
            }
            applySeatPattern(ids, '∏');
          }

          function activateEPattern() {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            const count = state.students.length;
            const ensureGridSize = size => {
              const target = clampGridDimension(size);
              if (state.gridRows < target) state.gridRows = target;
              if (state.gridCols < target) state.gridCols = target;
            };
            const coords = [];
            const push = (r, c) => coords.push(seatId(r, c));
            const addBase = () => {
              ensureGridSize(7);
              push(1, 1); push(1, 2); push(1, 3); push(1, 5); push(1, 6); push(1, 7);
              push(2, 1); push(2, 7);
              push(3, 1); push(3, 2); push(3, 3); push(3, 5); push(3, 6); push(3, 7);
              push(4, 1); push(4, 7);
              push(5, 1); push(5, 2); push(5, 3); push(5, 5); push(5, 6); push(5, 7);
            };
            const addMid = () => {
              ensureGridSize(7);
              push(6, 1); push(6, 7);
              push(7, 1); push(7, 2); push(7, 3); push(7, 5); push(7, 6); push(7, 7);
            };
            const addLarge = () => {
              ensureGridSize(9);
              push(8, 1); push(8, 7);
              push(9, 1); push(9, 2); push(9, 3); push(9, 5); push(9, 6); push(9, 7);
            };
            addBase();
            if (count > 22 && count <= 30) {
              addMid();
            } else if (count > 30) {
              addMid();
              addLarge();
            }
            applySeatPattern(coords, 'E');
          }

          function activateBars3Pattern() {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            const n = Math.max(1, Math.ceil(state.students.length * 0.333));
            if (state.gridCols < n) { state.gridCols = clampGridDimension(n); }
            const ids = [];
            const rows = [1, 3, 5];
            rows.forEach(row => {
              if (state.gridRows < row) state.gridRows = clampGridDimension(row);
              const usableCols = Math.min(n, state.gridCols);
              for (let c = 1; c <= usableCols; c++) {
                ids.push(seatId(row, c));
              }
            }
            );
            applySeatPattern(ids, '☰');
          }

          function activateBars4Pattern() {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            const n = Math.max(1, Math.ceil(state.students.length * 0.25));
            if (state.gridCols < n) { state.gridCols = clampGridDimension(n); }
            const rows = [1, 3, 5, 7];
            const ids = [];
            rows.forEach(row => {
              if (state.gridRows < row) state.gridRows = clampGridDimension(row);
              const usableCols = Math.min(n, state.gridCols);
              for (let c = 1; c <= usableCols; c++) {
                ids.push(seatId(row, c));
              }
            });
            applySeatPattern(ids, '≣');
          }

          function activateBars3GangPattern() {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            const n = Math.max(1, Math.ceil(state.students.length * 0.333));
            const gapCol = Math.max(1, Math.ceil(n / 2));
            const requiredCols = Math.max(n + 1, gapCol);
            if (state.gridCols < requiredCols) { state.gridCols = clampGridDimension(requiredCols); }
            const rows = [1, 3, 5];
            const ids = [];
            const maxCols = state.gridCols;
            rows.forEach(row => {
              if (state.gridRows < row) state.gridRows = clampGridDimension(row);
              const usableCols = Math.min(n, maxCols);
              for (let c = 1; c <= usableCols; c++) {
                if (c === gapCol) continue;
                ids.push(seatId(row, c));
              }
              if (n + 1 <= maxCols) {
                ids.push(seatId(row, n + 1));
              }
            });
            applySeatPattern(ids, '☰ ☰');
          }

          function activateBars4GangPattern() {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            const n = Math.max(1, Math.ceil(state.students.length * 0.25));
            const gapCol = Math.max(1, Math.ceil(n / 2));
            const requiredCols = Math.max(n + 1, gapCol);
            if (state.gridCols < requiredCols) { state.gridCols = clampGridDimension(requiredCols); }
            const rows = [1, 3, 5, 7];
            const ids = [];
            const maxCols = state.gridCols;
            rows.forEach(row => {
              if (state.gridRows < row) state.gridRows = clampGridDimension(row);
              const usableCols = Math.min(n, maxCols);
              for (let c = 1; c <= usableCols; c++) {
                if (c === gapCol) continue;
                ids.push(seatId(row, c));
              }
              if (n + 1 <= maxCols) {
                ids.push(seatId(row, n + 1));
              }
            });
            applySeatPattern(ids, '≣ ≣');
          }

          function applyGridDimensions(rows, cols, { rowOffset, colOffset, removedRows, removedCols }) {
            const remapSeat = (id) => {
              const coords = getSeatCoordinates(id);
              if (!coords || removedRows.has(coords.row) || removedCols.has(coords.column)) return null;
              const shifted = seatId(coords.row + rowOffset, coords.column + colOffset);
              return isSeatWithinBounds(shifted, rows, cols) ? shifted : null;
            };
            const activeSeats = new Set([...state.activeSeats].map(remapSeat).filter(Boolean));
            const seats = {};
            for (const [id, occupant] of Object.entries(state.seats)) {
              const shifted = remapSeat(id);
              if (shifted) seats[shifted] = occupant;
            }
            const mergedPairs = new Set();
            for (const key of state.mergedPairs) {
              const [first, second] = key.split('|').map(remapSeat);
              if (activeSeats.has(first) && activeSeats.has(second)) {
                mergedPairs.add(pairKey(first, second));
              }
            }
            state.gridRows = rows;
            state.gridCols = cols;
            state.activeSeats = activeSeats;
            state.seats = seats;
            state.mergedPairs = mergedPairs;
            state.justMergedPairs.clear();
            state.dragSourceSeat = null;
            state.dragSourceTable = null;
            state.dragPayloadType = null;
            buildGrid();
            refreshUnseated();
          }

          function minimizeGridToActiveBounds() {
            if (!state.activeSeats.size) {
              showMessage('Keine aktiven Sitzplätze zum Minimieren.', 'warn', { presentation: 'toast' });
              return;
            }
            const coords = [];
            state.activeSeats.forEach(id => {
              const [rStr, cStr] = id.split('-');
              const r = parseInt(rStr, 10);
              const c = parseInt(cStr, 10);
              if (Number.isFinite(r) && Number.isFinite(c)) {
                coords.push({ id, r, c });
              }
            });
            if (!coords.length) {
              showMessage('Keine gültigen Sitzplatzkoordinaten gefunden.', 'warn', { presentation: 'toast' });
              return;
            }
            let minRow = Infinity;
            let maxRow = -Infinity;
            let minCol = Infinity;
            let maxCol = -Infinity;
            coords.forEach(({ r, c }) => {
              if (r < minRow) minRow = r;
              if (r > maxRow) maxRow = r;
              if (c < minCol) minCol = c;
              if (c > maxCol) maxCol = c;
            });
            const newRows = Math.max(1, maxRow - minRow + 1);
            const newCols = Math.max(1, maxCol - minCol + 1);
            const rowShift = minRow - 1;
            const colShift = minCol - 1;
            const remapId = (id) => {
              if (typeof id !== 'string') return null;
              const [rStr, cStr] = id.split('-');
              const r = parseInt(rStr, 10);
              const c = parseInt(cStr, 10);
              if (!Number.isFinite(r) || !Number.isFinite(c)) return null;
              if (r < minRow || r > maxRow || c < minCol || c > maxCol) return null;
              const newR = r - rowShift;
              const newC = c - colShift;
              if (newR < 1 || newC < 1) return null;
              return seatId(newR, newC);
            };
            const remapSet = (set) => {
              const next = new Set();
              set.forEach(id => {
                const remapped = remapId(id);
                if (remapped) next.add(remapped);
              });
              return next;
            };
            const remappedSeats = {};
            Object.entries(state.seats).forEach(([id, val]) => {
              const remapped = remapId(id);
              if (remapped) remappedSeats[remapped] = val ?? null;
            });
            state.gridRows = clampGridDimension(newRows);
            state.gridCols = clampGridDimension(newCols);
            state.activeSeats = remapSet(state.activeSeats);
            state.seats = remappedSeats;
            state.dragSourceSeat = null;
            state.dragPayloadType = null;
            if (els.gridDialogRows) els.gridDialogRows.value = state.gridRows;
            if (els.gridDialogCols) els.gridDialogCols.value = state.gridCols;
            buildGrid();
            refreshUnseated();
          }

          function gridDialogInputForEdge(edge) {
            return edge === 'top' || edge === 'bottom' ? els.gridDialogRows : els.gridDialogCols;
          }

          function canChangeGridDialogEdge(input, action) {
            return input.validity.valid && (action === 'remove'
              ? input.valueAsNumber > 1
              : input.valueAsNumber < MAX_GRID_SIZE);
          }

          function renderGridDialogPreview() {
            if (!gridDialogDraft) return;
            if (els.gridDialogRows.validity.valid) gridDialogDraft.rows = els.gridDialogRows.valueAsNumber;
            if (els.gridDialogCols.validity.valid) gridDialogDraft.cols = els.gridDialogCols.valueAsNumber;
            const { rows, cols, rowOffset, colOffset, removedRows, removedCols } = gridDialogDraft;
            const preview = els.gridDialogPreview;
            const width = cols * Math.min(18, 210 / Math.max(rows, cols));
            preview.parentElement.style.setProperty('--grid-preview-width', `${width}px`);
            preview.style.aspectRatio = `${cols} / ${rows}`;
            preview.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
            preview.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
            preview.classList.toggle('is-flipped', state.perspectiveFlipped);
            const cells = document.createDocumentFragment();
            for (let row = 1; row <= rows; row += 1) {
              for (let col = 1; col <= cols; col += 1) {
                const sourceRow = row - rowOffset;
                const sourceCol = col - colOffset;
                const isRemoved = removedRows.has(sourceRow) || removedCols.has(sourceCol);
                const id = seatId(sourceRow, sourceCol);
                const cell = document.createElement('span');
                cell.className = 'grid-dialog-preview-cell';
                cell.classList.toggle('is-active', !isRemoved && state.activeSeats.has(id));
                cell.classList.toggle('is-teacher', !isRemoved && state.seats[id] === 'TEACHER');
                cells.appendChild(cell);
              }
            }
            preview.replaceChildren(cells);
            els.gridDialogEdgeButtons.forEach(button => {
              const input = gridDialogInputForEdge(button.dataset.gridEdge);
              button.disabled = !canChangeGridDialogEdge(input, button.dataset.gridEdgeAction);
            });
          }

          function changeGridDialogEdge(edge, action) {
            const input = gridDialogInputForEdge(edge);
            if (!gridDialogDraft || !canChangeGridDialogEdge(input, action)) return;
            const leading = (edge === 'top' || edge === 'left') !== state.perspectiveFlipped;
            const isRow = input === els.gridDialogRows;
            const offset = isRow ? 'rowOffset' : 'colOffset';
            const delta = action === 'remove' ? -1 : 1;
            if (action === 'remove') {
              const removed = isRow ? gridDialogDraft.removedRows : gridDialogDraft.removedCols;
              const index = leading ? 1 : input.valueAsNumber;
              removed.add(index - gridDialogDraft[offset]);
            }
            input.valueAsNumber += delta;
            if (leading) gridDialogDraft[offset] += delta;
            renderGridDialogPreview();
          }

          function showGridDialog() {
            if (!els.gridDialog || els.gridDialog.open) return;
            gridDialogDraft = {
              rows: state.gridRows,
              cols: state.gridCols,
              rowOffset: 0,
              colOffset: 0,
              removedRows: new Set(),
              removedCols: new Set(),
            };
            els.gridDialogRows.value = state.gridRows;
            els.gridDialogCols.value = state.gridCols;
            renderGridDialogPreview();
            if (typeof els.gridDialog.showModal === 'function') {
              els.gridDialog.showModal();
            } else {
              els.gridDialog.setAttribute('open', 'open');
            }
            const focusDialog = () => {
              if (els.gridDialog) els.gridDialog.focus({ preventScroll: true });
            };
            if (typeof queueMicrotask === 'function') { queueMicrotask(focusDialog); }
            else { setTimeout(focusDialog, 0); }
          }

          function closeGridDialog() {
            if (!els.gridDialog) return;
            gridDialogDraft = null;
            if (typeof els.gridDialog.close === 'function') {
              if (els.gridDialog.open) els.gridDialog.close();
            }
            els.gridDialog.removeAttribute('open');
          }

          function openCriteriaDialog() {
            if (!els.criteriaDialog) return;
            if (typeof els.criteriaDialog.showModal === 'function') {
              if (!els.criteriaDialog.open) els.criteriaDialog.showModal();
            } else {
              els.criteriaDialog.setAttribute('open', 'open');
            }
            const focusDialog = () => {
              if (els.criteriaDialog) els.criteriaDialog.focus({ preventScroll: true });
            };
            if (typeof queueMicrotask === 'function') { queueMicrotask(focusDialog); }
            else { setTimeout(focusDialog, 0); }
          }

          function closeCriteriaDialog() {
            if (!els.criteriaDialog) return;
            if (typeof els.criteriaDialog.close === 'function') {
              if (els.criteriaDialog.open) els.criteriaDialog.close();
            }
            els.criteriaDialog.removeAttribute('open');
          }

          function buildPreferenceConflictsTable(conflicts) {
            if (!els.preferenceConflictsTableBody) return;
            els.preferenceConflictsTableBody.textContent = '';
            const sortedConflicts = Array.isArray(conflicts) ? conflicts.slice().sort((a, b) => {
              const aBuddyOwner = formatStudentLabel(a?.buddyOwner);
              const bBuddyOwner = formatStudentLabel(b?.buddyOwner);
              const ownerOrder = aBuddyOwner.localeCompare(bBuddyOwner, 'de');
              if (ownerOrder) return ownerOrder;
              return formatStudentLabel(a?.foeOwner).localeCompare(formatStudentLabel(b?.foeOwner), 'de');
            }) : [];

            sortedConflicts.forEach(conflict => {
              const buddyOwnerName = formatStudentLabel(conflict?.buddyOwner);
              const foeOwnerName = formatStudentLabel(conflict?.foeOwner);
              const tr = document.createElement('tr');
              [
                buddyOwnerName,
                foeOwnerName,
                foeOwnerName,
                `nicht ${buddyOwnerName}`,
              ].forEach((value, index) => {
                const td = document.createElement('td');
                td.className = index === 1 ? 'preference-conflict-good' : index === 3 ? 'preference-conflict-bad' : 'preference-conflict-name';
                td.textContent = value;
                tr.appendChild(td);
              });
              els.preferenceConflictsTableBody.appendChild(tr);
            });
          }

          function openPreferenceConflictsDialog(conflicts) {
            if (!els.preferenceConflictsDialog) return;
            buildPreferenceConflictsTable(conflicts);
            if (typeof els.preferenceConflictsDialog.showModal === 'function') {
              if (!els.preferenceConflictsDialog.open) els.preferenceConflictsDialog.showModal();
            } else {
              els.preferenceConflictsDialog.setAttribute('open', 'open');
            }
            const focusDialog = () => {
              els.preferenceConflictsDialog?.focus({ preventScroll: true });
            };
            if (typeof queueMicrotask === 'function') { queueMicrotask(focusDialog); }
            else { setTimeout(focusDialog, 0); }
          }

          function closePreferenceConflictsDialog() {
            if (!els.preferenceConflictsDialog) return;
            if (typeof els.preferenceConflictsDialog.close === 'function') {
              if (els.preferenceConflictsDialog.open) els.preferenceConflictsDialog.close();
            }
            els.preferenceConflictsDialog.removeAttribute('open');
          }

          function openSummaryDialog() {
            if (!els.summaryDialog) return;
            buildSummaryTable();
            syncSeatScoreToggleButton();
            if (typeof els.summaryDialog.showModal === 'function') {
              if (!els.summaryDialog.open) els.summaryDialog.showModal();
            } else {
              els.summaryDialog.setAttribute('open', 'open');
            }
            const focusDialog = () => {
              if (els.summaryDialog) els.summaryDialog.focus({ preventScroll: true });
            };
            if (typeof queueMicrotask === 'function') { queueMicrotask(focusDialog); }
            else { setTimeout(focusDialog, 0); }
          }

          function closeSummaryDialog() {
            if (!els.summaryDialog) return;
            if (typeof els.summaryDialog.close === 'function') {
              if (els.summaryDialog.open) els.summaryDialog.close();
            }
            els.summaryDialog.removeAttribute('open');
          }

          function requiredDimensionForGrid(cellSize, cells) {
            const safeCells = Math.max(1, Math.min(MAX_GRID_SIZE, Math.round(Number(cells) || 0) || 1));
            const gap = GRID_LAYOUT_DEFAULTS.gap;
            const padding = GRID_LAYOUT_DEFAULTS.padding;
            const between = Math.max(0, safeCells - 1) * gap;
            return (safeCells * cellSize) + between + (padding * 2);
          }

          function shouldUseCompactGrid() {
            if (!els.gridWrap) return false;
            const { clientWidth, clientHeight } = els.gridWrap;
            if (clientWidth <= 0 || clientHeight <= 0) return false;
            const cols = Math.max(1, Math.min(MAX_GRID_SIZE, Number(state.gridCols) || MIN_VISIBLE_GRID_DIMENSION));
            const rows = Math.max(1, Math.min(MAX_GRID_SIZE, Number(state.gridRows) || MIN_VISIBLE_GRID_DIMENSION));
            const requiresWidth = requiredDimensionForGrid(GRID_LAYOUT_DEFAULTS.seatWidth, cols);
            const requiresHeight = requiredDimensionForGrid(GRID_LAYOUT_DEFAULTS.seatHeight, rows);
            return clientWidth < requiresWidth || clientHeight < requiresHeight;
          }

          function currentGridGap() {
            if (!els.grid || typeof getComputedStyle !== 'function') return GRID_LAYOUT_DEFAULTS.gap;
            const style = getComputedStyle(els.grid);
            const gapStr = (style.gap || style.columnGap || `${GRID_LAYOUT_DEFAULTS.gap}px`);
            const first = gapStr.split(' ')[0];
            const val = parseFloat(first);
            return Number.isFinite(val) ? val : GRID_LAYOUT_DEFAULTS.gap;
          }

          function parsePx(value, fallback = 0) {
            const num = parseFloat(value);
            return Number.isFinite(num) ? num : fallback;
          }

          function isSeatplanCollapsedViewport() {
            const hostApp = els.gridWrap?.closest('.app');
            return Boolean(
              hostApp?.classList.contains('app-tab-seatplan')
              && (
                hostApp.classList.contains('is-collapsing')
                || hostApp.classList.contains('chrome-collapsed')
              )
            );
          }

          function getElementPaddingSize(element) {
            if (!element || typeof getComputedStyle !== 'function') {
              return { x: 0, y: 0 };
            }
            const style = getComputedStyle(element);
            return {
              x: parsePx(style.paddingLeft) + parsePx(style.paddingRight),
              y: parsePx(style.paddingTop) + parsePx(style.paddingBottom),
            };
          }

          function getElementContentBoxSize(element) {
            if (!element) return { width: 0, height: 0 };
            const rect = element.getBoundingClientRect();
            const padding = getElementPaddingSize(element);
            return {
              width: Math.max(0, Math.round(Math.max(element.clientWidth - padding.x, rect.width - padding.x))),
              height: Math.max(0, Math.round(Math.max(element.clientHeight - padding.y, rect.height - padding.y))),
            };
          }

          function pickViewportDimension(candidates) {
            const sizes = candidates
              .map((value) => Math.max(0, Math.round(Number(value) || 0)));
            for (let index = 0; index < sizes.length; index += 1) {
              const candidate = sizes[index];
              const maxRemaining = Math.max(0, ...sizes.slice(index + 1));
              if (candidate > 40 && (maxRemaining <= 80 || candidate >= maxRemaining * 0.55)) {
                return candidate;
              }
            }
            return Math.max(0, ...sizes);
          }

          function rememberStableSeatplanViewportSize(size) {
            if (!size) return;
            const width = Math.max(0, Math.round(Number(size.width) || 0));
            const height = Math.max(0, Math.round(Number(size.height) || 0));
            if (width <= 80 || height <= 80) return;
            getGridWrapViewportSize._lastStable = { width, height };
          }

          function getGridWrapViewportSize() {
            if (!els.gridWrap) return { width: 0, height: 0 };
            let width = els.gridWrap.clientWidth;
            let height = els.gridWrap.clientHeight;
            const wrapRect = els.gridWrap.getBoundingClientRect();
            const host = els.gridWrap.closest('#seatplan-main-host');
            const main = els.gridWrap.closest('.main');
            const seatplanCollapsed = isSeatplanCollapsedViewport();
            width = Math.max(width, Math.round(wrapRect.width));
            height = Math.max(height, Math.round(wrapRect.height));
            if (seatplanCollapsed) {
              const hostPadding = getElementPaddingSize(host);
              const mainSize = getElementContentBoxSize(main);
              const hostSize = getElementContentBoxSize(host);
              const visualViewportWidth = typeof window !== 'undefined'
                ? Math.max(
                  0,
                  Math.round(
                    ((window.visualViewport?.width ?? window.innerWidth ?? 0) || 0) - hostPadding.x
                  )
                )
                : 0;
              const visualViewportHeight = typeof window !== 'undefined'
                ? Math.max(
                  0,
                  Math.round(window.visualViewport?.height ?? window.innerHeight ?? 0)
                )
                : 0;
              const measured = {
                width: pickViewportDimension([
                  mainSize.width,
                  hostSize.width,
                  visualViewportWidth,
                  width,
                ]),
                height: pickViewportDimension([
                  mainSize.height,
                  hostSize.height,
                  visualViewportHeight,
                  height,
                ]),
              };
              const lastStable = getGridWrapViewportSize._lastStable || null;
              if (lastStable) {
                const unstableWidth = measured.width <= 80 && lastStable.width > 120;
                const unstableHeight = measured.height <= 80 && lastStable.height > 120;
                if (unstableWidth) measured.width = lastStable.width;
                if (unstableHeight) measured.height = lastStable.height;
              }
              rememberStableSeatplanViewportSize(measured);
              return measured;
            }
            if (width > 40 && height > 40) {
              const measured = { width, height };
              rememberStableSeatplanViewportSize(measured);
              return measured;
            }
            if (main) {
              const mainRect = main.getBoundingClientRect();
              width = Math.max(width, Math.round(mainRect.width));
              const topOffset = Math.max(0, wrapRect.top - mainRect.top);
              height = Math.max(height, Math.round(mainRect.height - topOffset));
            }
            if (host) {
              const hostRect = host.getBoundingClientRect();
              width = Math.max(width, Math.round(hostRect.width));
              height = Math.max(height, Math.round(hostRect.height));
            }
            const measured = { width, height };
            rememberStableSeatplanViewportSize(measured);
            return measured;
          }

          function updateGridAutoScale() {
            if (!els.grid || !els.gridWrap || typeof getComputedStyle !== 'function') return;
            const seatplanCollapsed = isSeatplanCollapsedViewport();
            const { width: wrapWidth, height: wrapHeight } = getGridWrapViewportSize();
            if (wrapWidth <= 40 || wrapHeight <= 40) {
              const lastStableScale = updateGridAutoScale._lastStableScale || null;
              if (seatplanCollapsed && lastStableScale) {
                els.grid.style.setProperty('--seatplan-fit-scale-x', String(lastStableScale.x));
                els.grid.style.setProperty('--seatplan-fit-scale-y', String(lastStableScale.y));
                els.grid.style.setProperty('--seatplan-fit-scale-gap', String(lastStableScale.gap));
                els.grid.style.setProperty('--seatplan-fit-scale-font', String(lastStableScale.font));
              } else if (!seatplanCollapsed) {
                els.grid.style.setProperty('--seatplan-fit-scale-x', '1');
                els.grid.style.setProperty('--seatplan-fit-scale-y', '1');
                els.grid.style.setProperty('--seatplan-fit-scale-gap', '1');
                els.grid.style.setProperty('--seatplan-fit-scale-font', '1');
              }
              scheduleCourseGradePickerPosition();
              if (typeof window !== 'undefined') {
                if (updateGridAutoScale._retryTimer) {
                  window.clearTimeout(updateGridAutoScale._retryTimer);
                }
                updateGridAutoScale._retryTimer = window.setTimeout(() => {
                  updateGridAutoScale._retryTimer = 0;
                  updateGridAutoScale();
                }, seatplanCollapsed ? 120 : 90);
              }
              return;
            }
            if (typeof window !== 'undefined' && updateGridAutoScale._retryTimer) {
              window.clearTimeout(updateGridAutoScale._retryTimer);
              updateGridAutoScale._retryTimer = 0;
            }

            const gridStyle = getComputedStyle(els.grid);
            const cols = Math.max(1, Number(state.gridCols) || 1);
            const rows = Math.max(1, Number(state.gridRows) || 1);
            const baseSeatWidth = parsePx(gridStyle.getPropertyValue('--seat-base-min-width'), GRID_LAYOUT_DEFAULTS.seatWidth);
            const baseSeatHeight = parsePx(gridStyle.getPropertyValue('--seat-base-min-height'), GRID_LAYOUT_DEFAULTS.seatHeight);
            const baseGap = parsePx(gridStyle.getPropertyValue('--seat-base-gap'), GRID_LAYOUT_DEFAULTS.gap);
            const minScale = seatplanCollapsed ? 0.18 : 0.06;
            const maxScaleX = 6;
            const maxScaleY = 2;
            const previousStableScale = updateGridAutoScale._lastStableScale || null;
            const fitReserveWidth = isIOSDevice ? 12 : 2;
            const fitReserveHeight = isIOSDevice ? 16 : 6;
            const safeWrapWidth = Math.max(1, wrapWidth - fitReserveWidth);
            const safeWrapHeight = Math.max(1, wrapHeight - fitReserveHeight);

            const setScaleVars = (scaleX, scaleY) => {
              const safeX = Math.max(minScale, Math.min(maxScaleX, scaleX));
              const safeY = Math.max(minScale, Math.min(maxScaleY, scaleY));
              const fontScale = Math.max(minScale, Math.min(safeX, safeY));
              els.grid.style.setProperty('--seatplan-fit-scale-x', String(safeX));
              els.grid.style.setProperty('--seatplan-fit-scale-y', String(safeY));
              els.grid.style.setProperty('--seatplan-fit-scale-gap', String(safeY));
              els.grid.style.setProperty('--seatplan-fit-scale-font', String(fontScale));
              updateGridAutoScale._lastStableScale = {
                x: safeX,
                y: safeY,
                gap: safeY,
                font: fontScale,
              };
              scheduleCourseGradePickerPosition();
              return { safeX, safeY };
            };
            const measureGridFit = () => {
              const wrapRect = els.gridWrap.getBoundingClientRect();
              const gridRect = els.grid.getBoundingClientRect();
              const contentWidth = Math.max(els.grid.scrollWidth, els.grid.offsetWidth, gridRect.width, 1);
              const contentHeight = Math.max(els.grid.scrollHeight, els.grid.offsetHeight, gridRect.height, 1);
              const scrollOverflowX = Math.max(0, els.grid.scrollWidth - safeWrapWidth);
              const scrollOverflowY = Math.max(0, els.grid.scrollHeight - safeWrapHeight);
              const rectOverflowX = Math.max(0, gridRect.right - wrapRect.right, wrapRect.left - gridRect.left);
              const rectOverflowY = Math.max(0, gridRect.bottom - wrapRect.bottom, wrapRect.top - gridRect.top);
              const overflowX = Math.max(scrollOverflowX, rectOverflowX);
              const overflowY = Math.max(scrollOverflowY, rectOverflowY);
              return { contentWidth, contentHeight, overflowX, overflowY };
            };

            const verticalGapUnits = Math.max(0, rows - 1) + 2;
            const horizontalGapUnits = Math.max(0, cols - 1) + 2;
            const heightDenominator = (rows * baseSeatHeight) + (verticalGapUnits * baseGap);
            let fitScaleY = Math.max(minScale, Math.min(maxScaleY, safeWrapHeight / Math.max(1, heightDenominator)));

            const scaledGap = baseGap * fitScaleY;
            const horizontalGapSpace = horizontalGapUnits * scaledGap;
            const seatWidthSpace = Math.max(1, safeWrapWidth - horizontalGapSpace);
            const widthDenominator = cols * baseSeatWidth;
            let fitScaleX = Math.max(minScale, Math.min(maxScaleX, seatWidthSpace / Math.max(1, widthDenominator)));

            if (isIOSDevice) {
              const widthDenominatorWithGap = (cols * baseSeatWidth) + (horizontalGapUnits * baseGap);
              const heightDenominatorWithGap = (rows * baseSeatHeight) + (verticalGapUnits * baseGap);
              let uniformScale = Math.max(
                minScale,
                Math.min(
                  maxScaleY,
                  safeWrapWidth / Math.max(1, widthDenominatorWithGap),
                  safeWrapHeight / Math.max(1, heightDenominatorWithGap)
                )
              );
              const setUniformScale = (scale) => setScaleVars(scale, scale);
              for (let pass = 0; pass < 8; pass += 1) {
                const applied = setUniformScale(uniformScale);
                uniformScale = Math.min(applied.safeX, applied.safeY);
                const { contentWidth, contentHeight, overflowX, overflowY } = measureGridFit();
                if (overflowX <= 0.2 && overflowY <= 0.2) break;
                const shrink = Math.min(
                  (safeWrapWidth - 1) / Math.max(1, contentWidth),
                  (safeWrapHeight - 1) / Math.max(1, contentHeight),
                  0.995
                );
                uniformScale = Math.max(minScale, uniformScale * shrink);
              }
              setUniformScale(uniformScale);
              return;
            }

            for (let pass = 0; pass < 7; pass += 1) {
              const initial = setScaleVars(fitScaleX, fitScaleY);
              fitScaleX = initial.safeX;
              fitScaleY = initial.safeY;
              const { contentWidth, contentHeight, overflowX, overflowY } = measureGridFit();

              if (overflowX > 0.2) {
                fitScaleX = Math.max(minScale, fitScaleX * (safeWrapWidth / Math.max(1, contentWidth)) * 0.995);
              } else if (contentWidth < safeWrapWidth * 0.94) {
                fitScaleX = Math.min(maxScaleX, fitScaleX * (safeWrapWidth / Math.max(1, contentWidth)));
              }

              if (overflowY > 0.2) {
                fitScaleY = Math.max(minScale, fitScaleY * (safeWrapHeight / Math.max(1, contentHeight)) * 0.995);
              }

              setScaleVars(fitScaleX, fitScaleY);
              if (overflowX <= 0.2 && overflowY <= 0.2) break;
            }
            for (let pass = 0; pass < 3; pass += 1) {
              const { overflowX, overflowY } = measureGridFit();
              if (overflowX <= 0.2 && overflowY <= 0.2) break;
              if (overflowX > 0.2) {
                fitScaleX = Math.max(minScale, fitScaleX * (safeWrapWidth / Math.max(1, safeWrapWidth + overflowX)) * 0.995);
              }
              if (overflowY > 0.2) {
                fitScaleY = Math.max(minScale, fitScaleY * (safeWrapHeight / Math.max(1, safeWrapHeight + overflowY)) * 0.995);
              }
              setScaleVars(fitScaleX, fitScaleY);
            }
            if (seatplanCollapsed) {
              if (previousStableScale && (fitScaleX <= 0.185 || fitScaleY <= 0.185)) {
                const fallbackX = Math.max(minScale, previousStableScale.x);
                const fallbackY = Math.max(minScale, previousStableScale.y);
                const fallbackGap = Math.max(minScale, previousStableScale.gap);
                const fallbackFont = Math.max(minScale, previousStableScale.font);
                els.grid.style.setProperty('--seatplan-fit-scale-x', String(fallbackX));
                els.grid.style.setProperty('--seatplan-fit-scale-y', String(fallbackY));
                els.grid.style.setProperty('--seatplan-fit-scale-gap', String(fallbackGap));
                els.grid.style.setProperty('--seatplan-fit-scale-font', String(fallbackFont));
                updateGridAutoScale._lastStableScale = {
                  x: fallbackX,
                  y: fallbackY,
                  gap: fallbackGap,
                  font: fallbackFont,
                };
                scheduleCourseGradePickerPosition();
              }
            }
          }

          function updateGridViewportMode() {
            if (!els.grid) return;
            const compact = shouldUseCompactGrid();
            els.grid.classList.toggle('grid-compact', compact);
            updateGridAutoScale();
            scheduleFitSeatTileText();
            renderSeatLinks();
            scheduleCourseGradePickerPosition();
          }

          function fitSeatTileText(grid = els.grid) {
            if (!grid || typeof getComputedStyle !== 'function') return;
            const contents = [...grid.querySelectorAll('.seat .seat-content:not(.teacher)')];
            contents.forEach(content => {
              const nameBlock = content.querySelector('.seat-name-lines');
              content.style.fontSize = '';
              content.style.lineHeight = '';
              nameBlock?.style.removeProperty('font-size');
              nameBlock?.style.removeProperty('line-height');
            });
            const canvas = fitSeatTileText._canvas || document.createElement('canvas');
            const context = canvas.getContext('2d');
            fitSeatTileText._canvas = canvas;
            if (!context) return;
            const fitted = [];
            contents.forEach(content => {
              const seat = content.closest('.seat');
              const name = content.closest('.name');
              if (!seat || !name) return;
              if (seat.clientWidth <= 1 || seat.clientHeight <= 1) return;
              const nameBlock = content.querySelector('.seat-name-lines');
              if (!nameBlock) return;
              const lines = [...nameBlock.querySelectorAll('.seat-name-line')];
              if (!lines.length) return;
              const nameStyle = getComputedStyle(name);
              const baseSize = parsePx(nameStyle.fontSize, 16);
              const availableWidth = Math.max(1, name.clientWidth - 4);
              const portrait = content.querySelector(
                '.seat-grade-student-portrait, .seat-grade-student-portrait-placeholder',
              );
              const contentStyle = getComputedStyle(content);
              const portraitHeight = portrait instanceof HTMLElement ? portrait.getBoundingClientRect().height : 0;
              const portraitGap = portraitHeight > 0
                ? parsePx(contentStyle.rowGap || contentStyle.gap, 0)
                : 0;
              const availableHeight = Math.max(1, name.clientHeight - 4 - portraitHeight - portraitGap);
              const maxHeightLimitedSize = portraitHeight > 0
                ? availableHeight
                : availableHeight * 0.5;
              const maxSize = Math.max(8, Math.min(72, Math.max(
                baseSize,
                Math.min(maxHeightLimitedSize, availableWidth * 0.62)
              )));
              const lineStyle = getComputedStyle(lines[0]);
              context.font = `${lineStyle.fontStyle} ${lineStyle.fontWeight} 1px ${lineStyle.fontFamily}`;
              const letterSpacing = parsePx(lineStyle.letterSpacing, 0) / Math.max(1, baseSize);
              const widestLine = Math.max(...lines.map(line => (
                context.measureText(line.textContent || '').width
                  + Math.max(0, (line.textContent || '').length - 1) * letterSpacing
              )));
              const widthLimitedSize = availableWidth / Math.max(1, widestLine);
              const heightFactor = maxSize <= 10 ? 1.2 : 1.24;
              const heightLimitedSize = availableHeight / Math.max(1, lines.length * heightFactor);
              const size = Math.max(4, Math.min(maxSize, widthLimitedSize, heightLimitedSize) - 0.25);
              fitted.push({
                content,
                nameBlock,
                size,
              });
            });
            if (!fitted.length) {
              return;
            }
            const sharedSize = Math.min(...fitted.map(item => item.size));
            const lineHeight = sharedSize <= 10 ? '1.08' : '1.12';
            fitted.forEach(({ content, nameBlock }) => {
              content.style.fontSize = `${sharedSize}px`;
              content.style.lineHeight = lineHeight;
              nameBlock.style.fontSize = `${sharedSize}px`;
              nameBlock.style.lineHeight = lineHeight;
            });
          }

          function scheduleFitSeatTileText() {
            if (typeof requestAnimationFrame !== 'function') {
              fitSeatTileText();
              return;
            }
            if (scheduleFitSeatTileText._pending) return;
            scheduleFitSeatTileText._pending = true;
            requestAnimationFrame(() => {
              scheduleFitSeatTileText._pending = false;
              fitSeatTileText();
            });
          }

          function handleGridLinkClick(e) {
            const link = e.target.closest('.grid-link');
            if (!link) return;
            if (Date.now() < mergedTableDragClickSuppressedUntil) return;
            const aId = link.dataset.a;
            const bId = link.dataset.b;
            const merged = link.dataset.merged === '1';
            if (merged) {
              unmergePair(aId, bId);
            } else if (aId && bId) {
              triggerMergeAnimation(aId, bId);
            }
          }

          function ensureGridLinksLayer(clearContents = false) {
            if (!els.grid) return null;
            let layer = els.grid.querySelector('.grid-links-layer');
            if (!layer) {
              layer = document.createElement('div');
              layer.className = 'grid-links-layer';
              layer.setAttribute('aria-hidden', 'true');
              layer.addEventListener('click', handleGridLinkClick);
              els.grid.appendChild(layer);
            }
            if (clearContents) {
              layer.innerHTML = '';
            }
            return layer;
          }

          function ensureMergeLayer(clearContents = false) {
            if (!els.grid) return null;
            let layer = els.grid.querySelector('.grid-merge-layer');
            if (!layer) {
              layer = document.createElement('div');
              layer.className = 'grid-merge-layer';
              layer.setAttribute('aria-hidden', 'true');
              els.grid.appendChild(layer);
            }
            if (clearContents) {
              layer.innerHTML = '';
            }
            return layer;
          }

          function pairKey(a, b) {
            if (!a || !b) return null;
            return [a, b].sort().join('|');
          }

          function getSeatCoordinates(id) {
            const [row, column] = String(id || '').split('-').map(Number);
            if (!Number.isInteger(row) || !Number.isInteger(column)) return null;
            if (row < 1 || row > state.gridRows || column < 1 || column > state.gridCols) return null;
            return { row, column };
          }

          function getMergedTableDescriptor(seatId) {
            if (!seatId || !state.mergedPairs?.size) return null;
            const matchingKeys = [...state.mergedPairs].filter(key => {
              const [aId, bId] = String(key || '').split('|');
              return aId === seatId || bId === seatId;
            });
            if (matchingKeys.length !== 1) return null;
            const key = matchingKeys[0];
            const [firstId, secondId] = String(key || '').split('|');
            if (!firstId || !secondId || !state.activeSeats.has(firstId) || !state.activeSeats.has(secondId)) return null;
            if (state.seats[firstId] === 'TEACHER' || state.seats[secondId] === 'TEACHER') return null;
            const first = getSeatCoordinates(firstId);
            const second = getSeatCoordinates(secondId);
            if (!first || !second) return null;
            const rowDistance = Math.abs(first.row - second.row);
            const columnDistance = Math.abs(first.column - second.column);
            if ((rowDistance + columnDistance) !== 1) return null;
            const orientation = columnDistance === 1 ? 'horizontal' : 'vertical';
            const firstIsAnchor = orientation === 'horizontal'
              ? first.column < second.column
              : first.row < second.row;
            const anchorId = firstIsAnchor ? firstId : secondId;
            const partnerId = firstIsAnchor ? secondId : firstId;
            const partnerKeys = [...state.mergedPairs].filter(candidate => {
              const [aId, bId] = String(candidate || '').split('|');
              return aId === partnerId || bId === partnerId;
            });
            if (partnerKeys.length !== 1) return null;
            return { key, anchorId, partnerId, seatIds: [anchorId, partnerId], orientation };
          }

          function getMergedTableDropTarget(sourceTable, targetId) {
            if (!sourceTable || !targetId || sourceTable.seatIds.includes(targetId)) return null;
            const targetTable = getMergedTableDescriptor(targetId);
            if (targetTable) {
              if (targetTable.key === sourceTable.key) return null;
              return { type: 'swap', table: targetTable };
            }
            const target = getSeatCoordinates(targetId);
            if (!target) return null;
            const orientations = sourceTable.orientation === 'horizontal'
              ? ['horizontal', 'vertical']
              : ['vertical', 'horizontal'];
            for (const orientation of orientations) {
              const partnerId = orientation === 'horizontal'
                ? seatId(target.row, target.column + 1)
                : seatId(target.row + 1, target.column);
              if (!getSeatCoordinates(partnerId)) continue;
              if (state.activeSeats.has(targetId) || state.activeSeats.has(partnerId)) continue;
              if (state.seats[targetId] || state.seats[partnerId]) continue;
              return { type: 'move', seatIds: [targetId, partnerId], orientation };
            }
            return null;
          }

          function clearMergedTableDropPreview() {
            els.grid?.querySelectorAll('.seat.table-drop-target').forEach(seat => {
              seat.classList.remove('table-drop-target');
            });
          }

          function showMergedTableDropPreview(tablePayload, targetId) {
            clearMergedTableDropPreview();
            const sourceTable = getMergedTableDescriptor(tablePayload?.anchorId);
            if (!sourceTable || sourceTable.partnerId !== tablePayload?.partnerId) return null;
            const target = getMergedTableDropTarget(sourceTable, targetId);
            if (!target) return null;
            const targetSeatIds = target.type === 'swap'
              ? target.table.seatIds
              : target.seatIds;
            targetSeatIds.forEach(id => {
              els.grid?.querySelector(`[data-seat="${id}"]`)?.classList.add('table-drop-target');
            });
            return target;
          }

          function createMergedTableDragPreview(table, { touch = false } = {}) {
            const preview = document.createElement('div');
            preview.className = `table-drag-preview table-drag-preview--${table.orientation}`;
            if (touch) preview.classList.add('touch-drag-ghost');
            preview.setAttribute('aria-hidden', 'true');
            table.seatIds.forEach(id => {
              const seat = els.grid?.querySelector(`[data-seat="${id}"]`);
              const content = seat?.querySelector('.seat-content');
              const label = content?.dataset.label || content?.textContent?.trim() || 'Freier Platz';
              const tile = document.createElement('div');
              tile.className = 'table-drag-preview__seat';
              tile.textContent = label.replace(/\s+/g, ' ');
              preview.appendChild(tile);
            });
            document.body.appendChild(preview);
            return preview;
          }

          function applyMergedTableDropAction(tablePayload, targetId) {
            const sourceTable = getMergedTableDescriptor(tablePayload?.anchorId);
            if (!sourceTable || sourceTable.partnerId !== tablePayload?.partnerId) return false;
            const target = getMergedTableDropTarget(sourceTable, targetId);
            if (!target) return false;
            if (target.type === 'move') {
              const assignments = sourceTable.seatIds.map(id => state.seats[id] || null);
              sourceTable.seatIds.forEach(id => {
                state.activeSeats.delete(id);
                state.seats[id] = null;
              });
              target.seatIds.forEach((id, index) => {
                state.activeSeats.add(id);
                state.seats[id] = assignments[index];
              });
              state.mergedPairs.delete(sourceTable.key);
              state.mergedPairs.add(pairKey(target.seatIds[0], target.seatIds[1]));
            } else {
              const targetTable = target.table;
              const sourceAssignments = sourceTable.seatIds.map(id => state.seats[id] || null);
              const targetAssignments = targetTable.seatIds.map(id => state.seats[id] || null);
              sourceTable.seatIds.forEach((id, index) => {
                state.seats[id] = targetAssignments[index];
              });
              targetTable.seatIds.forEach((id, index) => {
                state.seats[id] = sourceAssignments[index];
              });
            }
            markOptimalScoreStale();
            renderSeats();
            refreshUnseated();
            return true;
          }

          function removeMergesInvolving(seatIds) {
            if (!state.mergedPairs || !seatIds || !seatIds.length) return;
            const blocked = new Set(seatIds.filter(Boolean));
            if (!blocked.size) return;
            const next = new Set();
            state.mergedPairs.forEach(key => {
              const [a, b] = (key || '').split('|');
              if (!blocked.has(a) && !blocked.has(b)) {
                next.add(key);
              }
            });
            state.mergedPairs = next;
          }

          function normalizeMergeToggleValue(value) {
            if (value === 'both' || value === 'nicht-zulässig' || value === 'zulässig') return value;
            return 'zulässig';
          }

          function syncMergeToggleUI(value) {
            const normalized = normalizeMergeToggleValue(value);
            const input = document.querySelector(`input[name="twoer-toggle"][value="${normalized}"]`);
            if (input) {
              input.checked = true;
            }
          }

          function applyMergeIconVisibility() {
            if (!els.grid) return;
            els.grid.classList.toggle('merge-icons-hidden', !!state.mergeSymbolsHidden);
          }

          function applySeatScoreVisibility() {
            if (!els.grid) return;
            const hideScores = !!state.seatScoresHidden || !hasAnyConfiguredPreference();
            els.grid.classList.toggle('seat-scores-hidden', hideScores);
          }

          function syncSeatScoreToggleButton() {
            if (!els.toggleSeatScores) return;
            const hidden = !!state.seatScoresHidden;
            els.toggleSeatScores.textContent = hidden ? 'Scores einblenden' : 'Scores ausblenden';
            els.toggleSeatScores.title = hidden ? 'Scores im Sitzplan anzeigen' : 'Scores im Sitzplan ausblenden';
          }

          function hasAnyConfiguredPreference() {
            if (getTeacherDistanceMap().size > 0) return true;
            if (!Array.isArray(state.students) || !state.students.length) return false;
            return state.students.some(student => {
              if (!student || typeof student !== 'object') return false;
              if (student.prefersAlone) return true;
              if (Array.isArray(student.buddies) && student.buddies.some(Boolean)) return true;
              if (Array.isArray(student.foes) && student.foes.some(Boolean)) return true;
              return typeof student.genderPref === 'string' && student.genderPref.trim() !== '';
            });
          }

          function applySidebarScoreVisibility() {
            if (!els.sidebarScore) return false;
            const visible = hasAnyConfiguredPreference();
            els.sidebarScore.hidden = false;
            els.sidebarScore.style.display = visible ? '' : 'none';
            if (!visible) {
              els.sidebarScore.setAttribute('aria-hidden', 'true');
              els.sidebarScore.setAttribute('tabindex', '-1');
            } else {
              els.sidebarScore.removeAttribute('aria-hidden');
              els.sidebarScore.setAttribute('tabindex', '0');
            }
            return visible;
          }

          function setMergeModeFromToggle(value) {
            const choice = normalizeMergeToggleValue(value);
            state.mergeToggleValue = choice;
            state.mergeMode = choice === 'nicht-zulässig' ? 'forbid' : 'allow';
            state.mergeSymbolsHidden = choice === 'both';
            if (state.mergeMode === 'forbid') {
              state.mergedPairs = new Set();
            }
            syncMergeToggleUI(choice);
            applyMergeIconVisibility();
            markOptimalScoreStale();
            updateGridAutoScale();
            renderSeatLinks();
          }

          function updateSidebarScore() {
            if (!els.sidebarScore) return;
            applySeatScoreVisibility();
            if (!applySidebarScoreVisibility()) {
              setSidebarScoreValue('Gesamtscore: –');
              els.sidebarScore.classList.remove('score-good', 'score-bad', 'score-neutral');
              els.sidebarScore.classList.add('score-neutral');
              state.lastSidebarScoreValue = null;
              updateSeatDiagnostics();
              return;
            }
            if (!state.activeSeats || !state.activeSeats.size) {
              setSidebarScoreValue('Gesamtscore: –');
              els.sidebarScore.classList.remove('score-good', 'score-bad', 'score-neutral');
              els.sidebarScore.classList.add('score-neutral');
              state.lastSidebarScoreValue = null;
              updateSeatDiagnostics();
              return;
            }
            const activeIds = Array.from(state.activeSeats);
            const activeSet = new Set(activeIds);
            const map = new Map();
            activeIds.forEach(id => { map.set(id, state.seats[id] || null); });
            const studentById = new Map((state.students || []).map(s => [s.id, s]));
            const mergedPairs = state.mergedPairs || new Set();
            const cost = countConflicts(map, activeSet, studentById, mergedPairs);
            if (!Number.isFinite(cost)) {
              setSidebarScoreValue('Gesamtscore: –');
              els.sidebarScore.classList.remove('score-good', 'score-bad', 'score-neutral');
              els.sidebarScore.classList.add('score-neutral');
              state.lastSidebarScoreValue = null;
              updateSeatDiagnostics();
              return;
            }
            const score = -cost;
            els.sidebarScore.classList.remove('score-good', 'score-bad', 'score-neutral');
            els.sidebarScore.classList.add(scoreClassForOptimal(score, state.optimalScore));
            const formatted = score.toFixed(1);
            setSidebarScoreValue(`Gesamtscore: ${formatted}`);
            state.lastSidebarScoreValue = score;
            updateSeatDiagnostics();
            if (state.optimalScoreStale && !state.optimalScorePending) {
              scheduleOptimalScoreRecalc('auto');
            }
          }

          function setSidebarScoreValue(text) {
            if (!els.sidebarScore) return;
            let valueEl = els.sidebarScore.querySelector('.sidebar-score-value');
            let subEl = els.sidebarScore.querySelector('.sidebar-score-sub');
            if (!valueEl) {
              els.sidebarScore.textContent = '';
              valueEl = document.createElement('span');
              valueEl.className = 'sidebar-score-value';
              els.sidebarScore.appendChild(valueEl);
            }
            if (subEl) {
              subEl.remove();
              subEl = null;
            }
            valueEl.textContent = text || 'Gesamtscore: –';
          }

          function formatScoreValue(score) {
            if (!Number.isFinite(score)) return '–';
            return (Math.abs(score - Math.round(score)) < 1e-9)
              ? String(Math.round(score))
              : score.toFixed(2);
          }

          function scoreClassForValue(score) {
            if (!Number.isFinite(score)) return 'score-neutral';
            if (score > 0.2) return 'score-good';
            if (score < -0.2) return 'score-bad';
            return 'score-neutral';
          }

          function scoreClassForOptimal(score, optimal) {
            if (!Number.isFinite(score) || !Number.isFinite(optimal)) return 'score-neutral';
            const denom = Math.max(1, Math.abs(optimal));
            const deviation = (optimal - score) / denom;
            if (deviation <= OPTIMAL_SCORE_THRESHOLDS.good) return 'score-good';
            if (deviation <= OPTIMAL_SCORE_THRESHOLDS.warn) return 'score-neutral';
            return 'score-bad';
          }

          function markOptimalScoreStale() {
            state.optimalScoreStale = true;
            state.optimalScoreVersion = (state.optimalScoreVersion || 0) + 1;
          }

          function scheduleOptimalScoreRecalc(reason = '') {
            if (!state.optimalScoreStale) return;
            if (optimalScoreTimer) {
              clearTimeout(optimalScoreTimer);
            }
            optimalScoreTimer = setTimeout(() => {
              optimalScoreTimer = null;
              recomputeOptimalScore(reason);
            }, 150);
          }

          function recomputeOptimalScore(reason = '') {
            if (!state.optimalScoreStale || state.optimalScorePending) return;
            if (!state.activeSeats || !state.activeSeats.size || !state.students.length) {
              state.optimalScore = null;
              state.optimalScoreStale = false;
              updateSidebarScore();
              return;
            }
            state.optimalScorePending = true;
            const version = state.optimalScoreVersion || 0;
            try {
              const activeIds = Array.from(state.activeSeats);
              const activeSet = new Set(activeIds);
              const map = new Map();
              activeIds.forEach(id => { map.set(id, state.seats[id] || null); });
              const studentById = new Map((state.students || []).map(s => [s.id, s]));
              if (!studentById.size) {
                state.optimalScore = null;
                state.optimalScoreStale = false;
                updateSidebarScore();
                return;
              }
              const lockedSeatIds = new Set();
              const teacherSeatId = [...map.entries()].find(([, val]) => val === 'TEACHER')?.[0] || null;
              if (teacherSeatId) lockedSeatIds.add(teacherSeatId);
              const res = improveSeatMapWithBestSwaps(map, activeIds, studentById, lockedSeatIds, {
                timeLimitMs: 200,
                maxPasses: 8,
              });
              const bestCost = Number.isFinite(res?.bestCost)
                ? res.bestCost
                : countConflicts(map, activeSet, studentById, state.mergedPairs || new Set());
              state.optimalScore = Number.isFinite(bestCost) ? -bestCost : null;
              if ((state.optimalScoreVersion || 0) === version) {
                state.optimalScoreStale = false;
                updateSidebarScore();
              } else {
                state.optimalScoreStale = true;
                scheduleOptimalScoreRecalc(reason || 'auto');
              }
            } finally {
              state.optimalScorePending = false;
            }
          }

          function formatNameList(list, limit = 3) {
            const names = Array.isArray(list) ? list.map(item => {
              if (!item) return '';
              if (typeof item === 'string') return item;
              return item.name || item.label || '';
            }).filter(Boolean) : [];
            if (!names.length) return '';
            if (names.length <= limit) return names.join(', ');
            const rest = names.length - limit;
            return `${names.slice(0, limit).join(', ')} (+${rest} weitere)`;
          }

          function scaledDistance34(value, dist) {
            if (!Number.isFinite(value)) return 0;
            if (dist === 3) return value;
            return 0;
          }

          function scaledBuddyDistance23(value, dist) {
            if (!Number.isFinite(value)) return 0;
            if (dist === 2) return value * 0.5;
            if (dist === 3) return value * 0.25;
            return 0;
          }

          function countInactiveOnSegment(r1, c1, r2, c2, activeHas) {
            if (!(activeHas && typeof activeHas.has === 'function')) return 0;
            if (r1 !== r2 && c1 !== c2) return Number.POSITIVE_INFINITY;
            const dr = Math.sign(r2 - r1);
            const dc = Math.sign(c2 - c1);
            let r = r1 + dr;
            let c = c1 + dc;
            let inactive = 0;
            while (r !== r2 || c !== c2) {
              if (!activeHas.has(seatId(r, c))) inactive += 1;
              r += dr;
              c += dc;
            }
            return inactive;
          }

          function minInactiveOnManhattanPath(a, b, activeHas) {
            if (!(a && b)) return 0;
            if (!(activeHas && typeof activeHas.has === 'function')) return 0;
            if (a.r === b.r) {
              return countInactiveOnSegment(a.r, a.c, b.r, b.c, activeHas);
            }
            if (a.c === b.c) {
              return countInactiveOnSegment(a.r, a.c, b.r, b.c, activeHas);
            }

            const c1Id = seatId(a.r, b.c);
            const path1Inactive = countInactiveOnSegment(a.r, a.c, a.r, b.c, activeHas)
              + countInactiveOnSegment(a.r, b.c, b.r, b.c, activeHas)
              + (activeHas.has(c1Id) ? 0 : 1);

            const c2Id = seatId(b.r, a.c);
            const path2Inactive = countInactiveOnSegment(a.r, a.c, b.r, a.c, activeHas)
              + countInactiveOnSegment(b.r, a.c, b.r, b.c, activeHas)
              + (activeHas.has(c2Id) ? 0 : 1);
            return Math.min(path1Inactive, path2Inactive);
          }

          function foeDistanceEffectFactor(a, b, activeHas) {
            const inactiveCount = minInactiveOnManhattanPath(a, b, activeHas);
            if (!Number.isFinite(inactiveCount) || inactiveCount >= 2) return 0;
            if (inactiveCount >= 1) return 0.5;
            return 1;
          }

          function computeSeatDiagnostics() {
            const bySeat = new Map();
            const byStudent = new Map();
            if (!state.activeSeats || !state.activeSeats.size) {
              return { bySeat, byStudent };
            }

            const activeIds = Array.from(state.activeSeats);
            const activeSet = new Set(activeIds);
            const studentById = new Map((state.students || []).map(s => [s.id, s]));
            const mergedPairs = state.mergedPairs || new Set();
            const teacherDistanceMap = getTeacherDistanceMap();
            const teacherDistanceWanted = new Set(Array.from(teacherDistanceMap.keys()));
            const genderAlternate = !!state.conditions?.genderAlternation;
            const cache = createConflictCache(activeSet, studentById, mergedPairs, {
              activeIds,
              genderAlternate,
              teacherDistanceMap,
              teacherDistanceWanted,
            });

            const seatMap = new Map();
            let teacherSeatId = null;
            activeIds.forEach(id => {
              const sid = state.seats[id] || null;
              seatMap.set(id, sid);
              if (sid === 'TEACHER') teacherSeatId = id;
            });

            const seatByStudent = new Map();
            const nameOf = (sid) => {
              const student = studentById.get(sid);
              if (student) return formatStudentLabel(student);
              return `ID ${sid || ''}`.trim();
            };

            seatMap.forEach((sid, seatId) => {
              if (!sid || sid === 'TEACHER') return;
              seatByStudent.set(sid, seatId);
              const student = studentById.get(sid);
              const diag = {
                studentId: sid,
                seatId,
                name: nameOf(sid),
                score: 0,
                front: { wants: false, status: 'neutral', dist: null, penalty: 0 },
                alone: { wants: !!student?.prefersAlone, neighbors: [] },
                neighbors: { foes: [], buddies: [], genderSame: [], genderChecked: 0 },
                genderMix: { penalty: 0, runs: [], blocks: 0 },
                buddyDistance: { near: [], mid: [] },
                foeDistance: { near: [], mid: [], far: [] },
                preferenceRows: [],
                hasBuddyPrefs: buddyCount(student) > 0,
                hasFoes: (cache.foeSetById.get(sid)?.size || 0) > 0,
              };
              byStudent.set(sid, diag);
              bySeat.set(seatId, diag);
            });

            const teacherCoords = teacherSeatId ? cache.seatCoords.get(teacherSeatId) : null;
            const teacherRowIdx = (teacherCoords && cache.rowIndex.has(teacherCoords.r))
              ? cache.rowIndex.get(teacherCoords.r)
              : null;

            byStudent.forEach(diag => {
              if (!teacherDistanceWanted.has(diag.studentId)) {
                diag.front = { wants: false, status: 'neutral', dist: null, penalty: 0 };
                return;
              }
              diag.front.wants = true;
              if (teacherRowIdx === null) {
                diag.front.status = 'warn';
                return;
              }
              const seatRowIdx = cache.seatRowIndex.get(diag.seatId);
              if (seatRowIdx === undefined) {
                diag.front.status = 'warn';
                return;
              }
              const dist = Math.abs(seatRowIdx - teacherRowIdx);
              diag.front.dist = dist;
              if (dist >= 3) {
                diag.front.status = 'bad';
                diag.front.penalty = 3;
              } else if (dist === 2) {
                diag.front.status = 'warn';
                diag.front.penalty = 1;
              } else {
                diag.front.status = 'ok';
                diag.front.penalty = 0;
              }
              diag.score += diag.front.penalty;
            });

            const genderPenalty = 1;
            const buddyBonusOneWay = BUDDY_ADJACENT_BONUS_ONE_WAY;
            const aloneNeighborPenalty = ALONE_NEIGHBOR_PENALTY;

            for (let i = 0; i < cache.adjacentPairs.length; i++) {
              const [aSeat, bSeat, mergeFactorRaw] = cache.adjacentPairs[i];
              const aId = seatMap.get(aSeat);
              const bId = seatMap.get(bSeat);
              if (!aId || !bId) continue;
              if (aId === 'TEACHER' || bId === 'TEACHER') continue;
              const diagA = byStudent.get(aId);
              const diagB = byStudent.get(bId);
              if (!diagA || !diagB) continue;
              const mergeFactor = Number.isFinite(mergeFactorRaw) ? mergeFactorRaw : 1;
              const alonePenalty = aloneNeighborPenalty * mergeFactor;
              if (diagA.alone?.wants) {
                diagA.alone.neighbors.push({ id: bId, name: diagB.name, mergeFactor });
                diagA.score += alonePenalty;
              }
              if (diagB.alone?.wants) {
                diagB.alone.neighbors.push({ id: aId, name: diagA.name, mergeFactor });
                diagB.score += alonePenalty;
              }

              if (cache.genderAlternate) {
                const gA = cache.genderById.get(aId);
                const gB = cache.genderById.get(bId);
                if (gA && gB) {
                  diagA.neighbors.genderChecked += 1;
                  diagB.neighbors.genderChecked += 1;
                  if (gA === gB) {
                    diagA.neighbors.genderSame.push({ id: bId, name: diagB.name });
                    diagB.neighbors.genderSame.push({ id: aId, name: diagA.name });
                    diagA.score += genderPenalty / 2;
                    diagB.score += genderPenalty / 2;
                  }
                }
              }

              const foesA = cache.foeSetById.get(aId);
              const foesB = cache.foeSetById.get(bId);
              const aFoeB = (foesA instanceof Set && foesA.has(bId));
              const bFoeA = (foesB instanceof Set && foesB.has(aId));
              if (aFoeB || bFoeA) {
                const penalty = 4 * mergeFactor;
                if (aFoeB) {
                  diagA.neighbors.foes.push({ id: bId, name: diagB.name, mergeFactor });
                  diagA.score += penalty;
                }
                if (bFoeA) {
                  diagB.neighbors.foes.push({ id: aId, name: diagA.name, mergeFactor });
                  diagB.score += penalty;
                }
                continue;
              }

              const aLikes = cache.buddySetById.get(aId)?.has(bId) || false;
              const bLikes = cache.buddySetById.get(bId)?.has(aId) || false;
              if (aLikes) {
                const bonus = -mergeFactor * buddyBonusOneWay;
                diagA.neighbors.buddies.push({ id: bId, name: diagB.name, mutual: bLikes, mergeFactor });
                diagA.score += bonus;
              }
              if (bLikes) {
                const bonus = -mergeFactor * buddyBonusOneWay;
                diagB.neighbors.buddies.push({ id: aId, name: diagA.name, mutual: aLikes, mergeFactor });
                diagB.score += bonus;
              }
            }

            if (cache.genderMode === GENDER_MODE_MIXED) {
              const genderMixing = calculateGenderMixingPenalty(seatMap, cache);
              genderMixing.byStudent.forEach((entry, studentId) => {
                const diag = byStudent.get(studentId);
                if (!diag) return;
                diag.genderMix = {
                  penalty: entry.penalty,
                  runs: entry.runs.slice(),
                  blocks: entry.blocks,
                };
                diag.score += entry.penalty;
              });
            }

            for (const [sid, seatIdStr] of seatByStudent.entries()) {
              const diagA = byStudent.get(sid);
              if (!diagA) continue;
              const a = cache.seatCoords.get(seatIdStr);
              const preferenceRows = [];

              const buddies = cache.buddySetById.get(sid);
              if (buddies instanceof Set && buddies.size) {
                for (const buddyId of buddies) {
                  if (!buddyId) continue;
                  const buddySeat = seatByStudent.get(buddyId);
                  const buddyName = nameOf(buddyId);
                  if (!a || !buddySeat) {
                    preferenceRows.push({
                      type: 'Gut',
                      name: buddyName,
                      dist: null,
                      status: 'neutral',
                      statusText: 'Nicht platziert',
                    });
                    continue;
                  }
                  const b = cache.seatCoords.get(buddySeat);
                  if (!b) {
                    preferenceRows.push({
                      type: 'Gut',
                      name: buddyName,
                      dist: null,
                      status: 'neutral',
                      statusText: 'Nicht platziert',
                    });
                    continue;
                  }
                  const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                  const foesA = cache.foeSetById.get(sid);
                  const foesB = cache.foeSetById.get(buddyId);
                  const blocked = (foesA instanceof Set && foesA.has(buddyId))
                    || (foesB instanceof Set && foesB.has(sid));

                  if (dist === 1 && !blocked) {
                    preferenceRows.push({
                      type: 'Gut',
                      name: buddyName,
                      dist,
                      status: 'ok',
                      statusText: 'Erfüllt',
                    });
                    continue;
                  }

                  if (dist >= 2 && dist <= 3 && !blocked) {
                    const factor = foeDistanceEffectFactor(a, b, cache.activeHas);
                    const bonusAbs = scaledBuddyDistance23(BUDDY_DISTANCE_BASE_BONUS_ONE_WAY, dist) * factor;
                    if (bonusAbs) {
                      const bucket = dist === 2 ? 'near' : 'mid';
                      diagA.buddyDistance[bucket].push({
                        id: buddyId,
                        name: buddyName,
                        dist
                      });
                      diagA.score -= bonusAbs;
                    }
                    preferenceRows.push({
                      type: 'Gut',
                      name: buddyName,
                      dist,
                      status: 'warn',
                      statusText: dist === 2 ? 'Teilweise erfüllt (nah)' : 'Teilweise erfüllt',
                    });
                    continue;
                  }

                  preferenceRows.push({
                    type: 'Gut',
                    name: buddyName,
                    dist,
                    status: 'bad',
                    statusText: blocked ? 'Konflikt mit "schlecht"' : 'Nicht erfüllt',
                  });
                }
              }

              const foes = cache.foeSetById.get(sid);
              if (foes instanceof Set && foes.size) {
                for (const foeId of foes) {
                  if (!foeId) continue;
                  const foeSeat = seatByStudent.get(foeId);
                  const foeName = nameOf(foeId);
                  if (!a || !foeSeat) {
                    preferenceRows.push({
                      type: 'Schlecht',
                      name: foeName,
                      dist: null,
                      status: 'neutral',
                      statusText: 'Nicht platziert',
                    });
                    continue;
                  }
                  const b = cache.seatCoords.get(foeSeat);
                  if (!b) {
                    preferenceRows.push({
                      type: 'Schlecht',
                      name: foeName,
                      dist: null,
                      status: 'neutral',
                      statusText: 'Nicht platziert',
                    });
                    continue;
                  }
                  const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                  const factor = foeDistanceEffectFactor(a, b, cache.activeHas);
                  let penalty = 0;
                  let bucket = null;
                  if (dist === 2) {
                    penalty = 1 * factor;
                    bucket = 'near';
                  } else if (dist === 3) {
                    penalty = 0.2 * factor;
                    bucket = 'mid';
                  } else if (dist === 4) {
                    penalty = scaledDistance34(0.2, dist) * factor;
                    bucket = 'far';
                  }
                  if (penalty && bucket) {
                    diagA.foeDistance[bucket].push({
                      id: foeId,
                      name: foeName,
                      dist
                    });
                    diagA.score += penalty;
                  }

                  let status = 'ok';
                  let statusText = 'Erfüllt';
                  if (dist === 1) {
                    status = 'bad';
                    statusText = 'Nicht erfüllt';
                  } else if (dist === 2) {
                    status = 'bad';
                    statusText = 'Nicht erfüllt (zu nah)';
                  } else if (dist === 3) {
                    status = 'warn';
                    statusText = 'Teilweise erfüllt';
                  }
                  preferenceRows.push({
                    type: 'Schlecht',
                    name: foeName,
                    dist,
                    status,
                    statusText,
                  });
                }
              }
              diagA.preferenceRows = preferenceRows;
            }

            byStudent.forEach(diag => { diag.score = -diag.score; });

            return { bySeat, byStudent };
          }

          function createCriteriaItem(label, status, detail) {
            const item = document.createElement('div');
            item.className = `criteria-item ${status}`;
            const icon = document.createElement('div');
            icon.className = 'criteria-icon';
            const iconMap = { ok: '✓', warn: '⚠', bad: '✖', neutral: '•' };
            icon.textContent = iconMap[status] || '•';
            const body = document.createElement('div');
            body.className = 'criteria-body';
            const title = document.createElement('div');
            title.className = 'criteria-label';
            title.textContent = label;
            const info = document.createElement('div');
            info.className = 'criteria-detail';
            info.textContent = detail || '';
            body.appendChild(title);
            body.appendChild(info);
            item.appendChild(icon);
            item.appendChild(body);
            return item;
          }

          function createCriteriaPreferenceTable(diag) {
            const rows = Array.isArray(diag?.preferenceRows) ? diag.preferenceRows : [];
            if (!rows.length) return null;

            const section = document.createElement('section');
            section.className = 'criteria-pref-section';

            const title = document.createElement('div');
            title.className = 'criteria-pref-title';
            title.textContent = 'Sitznachbar-Wünsche';
            section.appendChild(title);

            const wrap = document.createElement('div');
            wrap.className = 'criteria-pref-table-wrap';
            const table = document.createElement('table');
            table.className = 'criteria-pref-table';
            const thead = document.createElement('thead');
            const headRow = document.createElement('tr');
            ['Typ', 'Person', 'Status', 'Distanz'].forEach(label => {
              const th = document.createElement('th');
              th.textContent = label;
              headRow.appendChild(th);
            });
            thead.appendChild(headRow);
            table.appendChild(thead);

            const tbody = document.createElement('tbody');
            rows.forEach(row => {
              const tr = document.createElement('tr');

              const tdType = document.createElement('td');
              tdType.className = 'criteria-pref-type';
              tdType.textContent = row.type || '–';
              tr.appendChild(tdType);

              const tdPerson = document.createElement('td');
              tdPerson.className = 'criteria-pref-person';
              tdPerson.textContent = row.name || '–';
              tr.appendChild(tdPerson);

              const tdStatus = document.createElement('td');
              const statusWrap = document.createElement('span');
              statusWrap.className = 'criteria-pref-status';
              statusWrap.appendChild(createStatusPill(row.status || 'neutral', row.statusText || ''));
              const statusText = document.createElement('span');
              statusText.textContent = row.statusText || '';
              statusWrap.appendChild(statusText);
              tdStatus.appendChild(statusWrap);
              tr.appendChild(tdStatus);

              const tdDist = document.createElement('td');
              tdDist.className = 'criteria-pref-distance';
              tdDist.textContent = Number.isFinite(row.dist) ? String(row.dist) : '–';
              tr.appendChild(tdDist);

              tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            wrap.appendChild(table);
            section.appendChild(wrap);
            return section;
          }

          function updateCriteriaPanel() {
            if (!els.criteriaList || !els.criteriaStudent) return;
            const diagMap = state.seatDiagnosticsByStudent;
            const selectedId = state.selectedStudentId;
            if (!(diagMap instanceof Map) || !selectedId || !diagMap.has(selectedId)) {
              els.criteriaStudent.textContent = 'Kein Platz ausgewählt';
              els.criteriaList.textContent = '';
              const empty = document.createElement('div');
              empty.className = 'criteria-empty';
              empty.textContent = 'Klicke auf den Score am Sitzplatz.';
              els.criteriaList.appendChild(empty);
              return;
            }

            const diag = diagMap.get(selectedId);
            els.criteriaStudent.textContent = '';
            const nameNode = document.createElement('span');
            nameNode.className = 'criteria-name';
            nameNode.textContent = diag.name;
            const scoreNode = document.createElement('span');
            scoreNode.className = `criteria-score-inline ${scoreClassForValue(diag.score)}`;
            scoreNode.textContent = `(${formatScoreValue(diag.score)})`;
            els.criteriaStudent.appendChild(nameNode);
            els.criteriaStudent.appendChild(scoreNode);
            els.criteriaList.textContent = '';

            const items = [];

            if (diag.front.wants) {
              if (diag.front.status === 'warn' && diag.front.dist === null) {
                items.push(createCriteriaItem('Vorne (Lehrkraft)', 'warn', 'Lehrkraft ist noch nicht platziert.'));
              } else if (diag.front.status === 'bad') {
                items.push(createCriteriaItem('Vorne (Lehrkraft)', 'bad', `Zu weit entfernt (Distanz ${diag.front.dist}).`));
              } else if (diag.front.status === 'warn') {
                items.push(createCriteriaItem('Vorne (Lehrkraft)', 'warn', `Etwas weit weg (Distanz ${diag.front.dist}).`));
              } else {
                items.push(createCriteriaItem('Vorne (Lehrkraft)', 'ok', 'Maximaler Abstand eingehalten.'));
              }
            }

            if (diag.alone?.wants) {
              const count = diag.alone.neighbors.length;
              if (count === 0) {
                items.push(createCriteriaItem('Alleine', 'ok', 'Keine Sitznachbarn direkt daneben.'));
              } else if (count === 1) {
                const names = formatNameList(diag.alone.neighbors, 2);
                items.push(createCriteriaItem('Alleine', 'warn', `1 Sitznachbar: ${names}.`));
              } else {
                const names = formatNameList(diag.alone.neighbors);
                items.push(createCriteriaItem('Alleine', 'bad', `Mehrere Sitznachbarn: ${names}.`));
              }
            }

            if (state.conditions?.genderMode === GENDER_MODE_FORCED && state.conditions?.genderAlternation) {
              if (diag.neighbors.genderChecked === 0) {
                items.push(createCriteriaItem('Geschlechterwechsel', 'neutral', 'Keine Geschlechterangaben vorhanden.'));
              } else if (diag.neighbors.genderSame.length) {
                const names = formatNameList(diag.neighbors.genderSame);
                items.push(createCriteriaItem('Geschlechterwechsel', 'bad', `Gleiches Geschlecht nebenan: ${names}.`));
              } else {
                items.push(createCriteriaItem('Geschlechterwechsel', 'ok', 'Abwechselnd zu den Sitznachbarn.'));
              }
            } else if (state.conditions?.genderMode === GENDER_MODE_MIXED) {
              const mix = diag.genderMix || { penalty: 0, runs: [], blocks: 0 };
              if (!genderCode(state.students.find(student => student.id === diag.studentId))) {
                items.push(createCriteriaItem('Durchmischung', 'neutral', 'Keine Geschlechtsangabe vorhanden.'));
              } else if (mix.penalty > 0) {
                const parts = [];
                if (mix.runs.length) parts.push(`${mix.runs.length} längere Reihe${mix.runs.length === 1 ? '' : 'n'}`);
                if (mix.blocks) parts.push(`${mix.blocks} gleich markierte 2×2-Fläche${mix.blocks === 1 ? '' : 'n'}`);
                const status = mix.penalty >= 1 ? 'bad' : 'warn';
                items.push(createCriteriaItem('Durchmischung', status, `Ansammlung erkannt: ${parts.join(', ')}.`));
              } else {
                items.push(createCriteriaItem('Durchmischung', 'ok', 'Keine auffällige Ansammlung.'));
              }
            }

            const prefTable = createCriteriaPreferenceTable(diag);
            if (!items.length && !prefTable) {
              const empty = document.createElement('div');
              empty.className = 'criteria-empty';
              empty.textContent = 'Keine aktiven Kriterien gesetzt.';
              els.criteriaList.appendChild(empty);
              return;
            }
            items.forEach(item => els.criteriaList.appendChild(item));
            if (prefTable) {
              els.criteriaList.appendChild(prefTable);
            }
          }

          function buildSummaryStatus(diag, key, opts = {}) {
            if (!diag) return { status: 'neutral', title: '' };
            if (key === 'front') {
              if (!diag.front?.wants) return { status: 'neutral', title: 'Kein Frontwunsch gesetzt.' };
              if (diag.front.status === 'warn' && diag.front.dist === null) {
                return { status: 'warn', title: 'Lehrkraft ist noch nicht platziert.' };
              }
              if (diag.front.status === 'bad') {
                return { status: 'bad', title: `Zu weit entfernt (Distanz ${diag.front.dist}).` };
              }
              if (diag.front.status === 'warn') {
                return { status: 'warn', title: `Etwas weit weg (Distanz ${diag.front.dist}).` };
              }
              return { status: 'ok', title: 'Maximaler Abstand eingehalten.' };
            }
            if (key === 'foes') {
              if (!diag.hasFoes) return { status: 'neutral', title: 'Keine schlechten Sitznachbarn definiert.' };
              if (diag.neighbors.foes.length) {
                return { status: 'bad', title: `Nebenan: ${formatNameList(diag.neighbors.foes)}` };
              }
              return { status: 'ok', title: 'Keine schlechten Sitznachbarn direkt daneben.' };
            }
            if (key === 'buddies') {
              if (!diag.hasBuddyPrefs) return { status: 'neutral', title: 'Keine Wunsch-Nachbarn definiert.' };
              if (diag.neighbors.buddies.length) {
                return { status: 'ok', title: `Nebenan: ${formatNameList(diag.neighbors.buddies)}` };
              }
              if (diag.buddyDistance.near.length) {
                return { status: 'warn', title: `Nah (Distanz 2): ${formatNameList(diag.buddyDistance.near)}` };
              }
              if (diag.buddyDistance.mid.length) {
                return { status: 'warn', title: `Relativ nah (Distanz 3): ${formatNameList(diag.buddyDistance.mid)}` };
              }
              return { status: 'warn', title: 'Kein Wunsch-Nachbar in Distanz 1-3.' };
            }
            if (key === 'alone') {
              if (!diag.alone?.wants) return { status: 'neutral', title: 'Kein Alleine-Wunsch gesetzt.' };
              const count = diag.alone.neighbors.length;
              if (count === 0) return { status: 'ok', title: 'Keine Sitznachbarn direkt daneben.' };
              if (count === 1) return { status: 'warn', title: `1 Sitznachbar: ${formatNameList(diag.alone.neighbors, 2)}` };
              return { status: 'bad', title: `Mehrere Sitznachbarn: ${formatNameList(diag.alone.neighbors)}` };
            }
            if (key === 'gender') {
              if (!opts.genderActive) return { status: 'neutral', title: 'Kriterium deaktiviert.' };
              if (opts.genderMode === GENDER_MODE_MIXED) {
                const mix = diag.genderMix || { penalty: 0, runs: [], blocks: 0 };
                if (!mix.penalty) return { status: 'ok', title: 'Keine auffällige Ansammlung.' };
                const details = [];
                if (mix.runs.length) details.push(`${mix.runs.length} längere Reihe${mix.runs.length === 1 ? '' : 'n'}`);
                if (mix.blocks) details.push(`${mix.blocks} gleich markierte 2×2-Fläche${mix.blocks === 1 ? '' : 'n'}`);
                return { status: mix.penalty >= 1 ? 'bad' : 'warn', title: `Ansammlung: ${details.join(', ')}.` };
              }
              if (diag.neighbors.genderChecked === 0) {
                return { status: 'neutral', title: 'Keine Geschlechterangaben vorhanden.' };
              }
              if (diag.neighbors.genderSame.length) {
                return { status: 'bad', title: `Gleiches Geschlecht nebenan: ${formatNameList(diag.neighbors.genderSame)}` };
              }
              return { status: 'ok', title: 'Abwechselnd zu den Sitznachbarn.' };
            }
            if (key === 'distance') {
              if (!diag.hasFoes) return { status: 'neutral', title: 'Keine schlechten Sitznachbarn definiert.' };
              if (diag.foeDistance.near.length) {
                return { status: 'bad', title: `Zu nah (Distanz 2): ${formatNameList(diag.foeDistance.near)}` };
              }
              if (diag.foeDistance.mid.length) {
                return { status: 'warn', title: `Relativ nah (Distanz 3): ${formatNameList(diag.foeDistance.mid)}` };
              }
              if (diag.foeDistance.far.length) {
                return { status: 'warn', title: `Noch nah (Distanz 4): ${formatNameList(diag.foeDistance.far)}` };
              }
              return { status: 'ok', title: 'Feinde auf Abstand.' };
            }
            return { status: 'neutral', title: '' };
          }

          function createStatusPill(status, title) {
            const pill = document.createElement('span');
            pill.className = `status-pill ${status}`;
            const iconMap = { ok: '✓', warn: '⚠', bad: '✖', neutral: '•' };
            pill.textContent = iconMap[status] || '•';
            if (title) pill.title = title;
            return pill;
          }

          function createSummarySeatPreferenceList(diag) {
            const rows = Array.isArray(diag?.preferenceRows) ? diag.preferenceRows : [];
            if (!rows.length) {
              const empty = document.createElement('span');
              empty.className = 'summary-pref-empty';
              empty.textContent = '–';
              return empty;
            }
            const sortedRows = rows.slice().sort((a, b) => {
              const ta = a?.type === 'Gut' ? 0 : 1;
              const tb = b?.type === 'Gut' ? 0 : 1;
              if (ta !== tb) return ta - tb;
              return String(a?.name || '').localeCompare(String(b?.name || ''), 'de');
            });

            const goodRows = sortedRows.filter(row => row?.type === 'Gut');
            const badRows = sortedRows.filter(row => row?.type === 'Schlecht');

            const wrap = document.createElement('div');
            wrap.className = 'summary-pref-split';

            const buildCol = (className, prefRows) => {
              const col = document.createElement('div');
              col.className = `summary-pref-col ${className}`.trim();

              if (!prefRows.length) {
                const empty = document.createElement('span');
                empty.className = 'summary-pref-empty';
                empty.textContent = '–';
                col.appendChild(empty);
                return col;
              }

              prefRows.forEach(row => {
                const entry = document.createElement('div');
                entry.className = 'summary-pref-entry';
                const distanceHint = Number.isFinite(row?.dist) ? `Distanz ${row.dist}` : 'Nicht platziert';
                const tooltip = [row?.statusText || '', distanceHint].filter(Boolean).join(' | ');
                entry.title = tooltip;

                const name = document.createElement('span');
                name.className = 'summary-pref-entry-name';
                name.textContent = row?.name || '–';
                name.title = tooltip;
                entry.appendChild(name);

                entry.appendChild(createStatusPill(row?.status || 'neutral', tooltip));
                col.appendChild(entry);
              });

              return col;
            };

            wrap.appendChild(buildCol('good', goodRows));
            wrap.appendChild(buildCol('bad', badRows));
            return wrap;
          }

          function buildSummaryTable() {
            if (!els.summaryTableBody || !els.summaryTableHead || !els.summaryEmpty) return;
            updateSeatDiagnostics();
            const diagMap = state.seatDiagnosticsByStudent;
            const rows = (diagMap instanceof Map) ? Array.from(diagMap.values()) : [];
            const genderMode = normalizeGenderMode(state.conditions?.genderMode);
            const genderActive = genderMode !== GENDER_MODE_IGNORE && hasGenderAssignments();
            const anyFront = rows.some(d => d.front?.wants);
            const anyAlone = rows.some(d => d.alone?.wants);
            const anySeatPrefs = rows.some(d => Array.isArray(d.preferenceRows) && d.preferenceRows.length);

            const columns = [
              { key: 'name', label: 'Name' },
              { key: 'score', label: 'Score' },
            ];
            if (anyFront) columns.push({ key: 'front', label: 'Vorne' });
            if (anyAlone) columns.push({ key: 'alone', label: 'Alleine' });
            if (anySeatPrefs) columns.push({ key: 'seatprefs', label: 'Sitznachbar-Wünsche' });
            if (genderActive) columns.push({ key: 'gender', label: genderMode === GENDER_MODE_MIXED ? 'Mischung' : 'm/w' });

            els.summaryTableHead.textContent = '';
            columns.forEach(col => {
              const th = document.createElement('th');
              th.className = `summary-col-${col.key}`;
              if (col.key === 'seatprefs') {
                const header = document.createElement('div');
                header.className = 'summary-seatprefs-header';

                const main = document.createElement('div');
                main.className = 'summary-seatprefs-header-main';
                main.textContent = col.label;
                header.appendChild(main);

                const split = document.createElement('div');
                split.className = 'summary-seatprefs-header-split';
                const good = document.createElement('span');
                good.className = 'summary-seatprefs-header-good';
                good.textContent = 'Gut';
                split.appendChild(good);
                const bad = document.createElement('span');
                bad.className = 'summary-seatprefs-header-bad';
                bad.textContent = 'Schlecht';
                split.appendChild(bad);
                header.appendChild(split);
                th.appendChild(header);
              } else {
                th.textContent = col.label;
              }
              els.summaryTableHead.appendChild(th);
            });

            els.summaryTableBody.textContent = '';
            if (!rows.length) {
              els.summaryEmpty.hidden = false;
              return;
            }
            els.summaryEmpty.hidden = true;

            rows.sort((a, b) => {
              const ds = (b.score || 0) - (a.score || 0);
              if (Math.abs(ds) > 1e-9) return ds;
              return String(a.name || '').localeCompare(String(b.name || ''), 'de');
            });

            rows.forEach(diag => {
              const tr = document.createElement('tr');
              columns.forEach(col => {
                const td = document.createElement('td');
                td.className = `summary-col-${col.key}`;
                if (col.key === 'name') {
                  const name = document.createElement('span');
                  name.className = 'summary-name';
                  name.textContent = diag.name;
                  td.appendChild(name);
                } else if (col.key === 'score') {
                  const score = document.createElement('span');
                  score.className = `summary-score ${scoreClassForValue(diag.score)}`;
                  score.textContent = formatScoreValue(diag.score);
                  td.appendChild(score);
                } else if (col.key === 'seatprefs') {
                  td.appendChild(createSummarySeatPreferenceList(diag));
                } else {
                  const status = buildSummaryStatus(diag, col.key, { genderActive, genderMode });
                  td.appendChild(createStatusPill(status.status, status.title));
                }
                tr.appendChild(td);
              });
              els.summaryTableBody.appendChild(tr);
            });
          }

          function updateSeatSelectionHighlight(bySeat) {
            if (!els.grid) return;
            const selectedId = String(state.selectedStudentId || '');
            els.grid.querySelectorAll('.seat.seat-selected').forEach(seat => seat.classList.remove('seat-selected'));
            if (!selectedId) return;
            const seatEntry = bySeat instanceof Map
              ? Array.from(bySeat.entries()).find(([, diag]) => String(diag.studentId || '') === selectedId)
              : null;
            const seatId = seatEntry?.[0] || Object.entries(state.seats || {})
              .find(([, value]) => String(value || '') === selectedId)?.[0];
            if (!seatId) return;
            const seatEl = els.grid.querySelector(`.seat[data-seat="${seatId}"]`);
            if (seatEl) seatEl.classList.add('seat-selected');
          }

          function selectStudentForCriteria(studentId) {
            state.selectedStudentId = studentId || null;
            updateCriteriaPanel();
            updateSeatSelectionHighlight(state.seatDiagnosticsBySeat);
            if (state.selectedStudentId) {
              openCriteriaDialog();
            }
          }

          function updateSeatDiagnostics() {
            const result = computeSeatDiagnostics();
            state.seatDiagnosticsBySeat = result.bySeat;
            state.seatDiagnosticsByStudent = result.byStudent;
            const showSeatScores = hasAnyConfiguredPreference();

            if (els.grid) {
              els.grid.querySelectorAll('.seat').forEach(seat => {
                seat.classList.remove('seat-selected');
                seat.querySelectorAll('.seat-score, .seat-info').forEach(node => node.remove());
                const seatId = seat.dataset.seat;
                const diag = result.bySeat.get(seatId);
                if (!diag || !showSeatScores) return;
                const scoreLink = document.createElement('a');
                scoreLink.href = '#';
                scoreLink.className = `seat-score ${scoreClassForValue(diag.score)}`;
                scoreLink.textContent = formatScoreValue(diag.score);
                scoreLink.title = 'Individueller Score (Kriterien anzeigen)';
                scoreLink.setAttribute('aria-label', `Kriterien für ${diag.name} anzeigen`);
                if (isCourseGradeMode()) {
                  scoreLink.tabIndex = -1;
                }
                scoreLink.addEventListener('click', (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  selectStudentForCriteria(diag.studentId);
                });
                scoreLink.addEventListener('keydown', (e) => {
                  if (e.key === ' ' || e.key === 'Spacebar') {
                    e.preventDefault();
                    selectStudentForCriteria(diag.studentId);
                  }
                });
                seat.appendChild(scoreLink);
              });
            }

            if (state.selectedStudentId && !result.byStudent.has(state.selectedStudentId)) {
              state.selectedStudentId = null;
            }
            updateCriteriaPanel();
            updateSeatSelectionHighlight(result.bySeat);
          }

          function renderSeatLinks() {
            updateSidebarScore();
            applyMergeIconVisibility();
            applySeatScoreVisibility();
            if (!els.grid) return;
            if (state.mergeMode === 'forbid') {
              state.mergedPairs = new Set();
              const layer = ensureGridLinksLayer(true);
              const mergeLayer = ensureMergeLayer(true);
              if (!layer || !mergeLayer) return;
              return;
            }
            if (state.mergedPairs && state.mergedPairs.size) {
              const next = new Set();
              state.mergedPairs.forEach(key => {
                const [a, b] = key.split('|');
                if (state.activeSeats.has(a) && state.activeSeats.has(b)) {
                  next.add(key);
                }
              });
              state.mergedPairs = next;
            }
            const layer = ensureGridLinksLayer(true);
            const mergeLayer = ensureMergeLayer(true);
            if (!layer || !mergeLayer || !state.activeSeats.size) return;
            const seatEls = new Map();
            const mergedMap = new Map();
            if (state.mergedPairs && state.mergedPairs.size) {
              state.mergedPairs.forEach(key => {
                const [a, b] = key.split('|');
                if (a && b) {
                  mergedMap.set(a, b);
                  mergedMap.set(b, a);
                }
              });
            }
            els.grid.querySelectorAll('.seat').forEach(el => {
              const id = el.dataset.seat;
              if (id) seatEls.set(id, el);
            });
            const pairs = [];
            state.activeSeats.forEach(id => {
              if (state.seats[id] === 'TEACHER') return;
              const [r, c] = (id || '').split('-').map(Number);
              if (!Number.isFinite(r) || !Number.isFinite(c)) return;
              const right = seatId(r, c + 1);
              const down = seatId(r + 1, c);
              const mergedWith = mergedMap.get(id) || null;
              const consider = (neighbor) => {
                if (!state.activeSeats.has(neighbor)) return;
                if (state.seats[neighbor] === 'TEACHER') return;
                const neighborMerged = mergedMap.get(neighbor) || null;
                if (mergedWith && mergedWith !== neighbor) return;
                if (neighborMerged && neighborMerged !== id) return;
                pairs.push([id, neighbor]);
              };
              consider(right);
              consider(down);
            });
            pairs.forEach(([aId, bId]) => {
              const aEl = seatEls.get(aId);
              const bEl = seatEls.get(bId);
              if (!aEl || !bEl) return;
              const key = pairKey(aId, bId);
              const aCenterX = aEl.offsetLeft + (aEl.offsetWidth / 2);
              const aCenterY = aEl.offsetTop + (aEl.offsetHeight / 2);
              const bCenterX = bEl.offsetLeft + (bEl.offsetWidth / 2);
              const bCenterY = bEl.offsetTop + (bEl.offsetHeight / 2);
              const x = (aCenterX + bCenterX) / 2;
              const y = (aCenterY + bCenterY) / 2;
              const isMerged = key && state.mergedPairs.has(key);
              const shouldAnimateUnderlay = key && state.justMergedPairs && state.justMergedPairs.has(key);
              if (isMerged) {
                const gap = currentGridGap();
                const pad = Math.max(2, Math.min(6, gap * 0.35));
                const left = Math.min(aEl.offsetLeft, bEl.offsetLeft) - pad;
                const top = Math.min(aEl.offsetTop, bEl.offsetTop) - pad;
                const right = Math.max(aEl.offsetLeft + aEl.offsetWidth, bEl.offsetLeft + bEl.offsetWidth) + pad;
                const bottom = Math.max(aEl.offsetTop + aEl.offsetHeight, bEl.offsetTop + bEl.offsetHeight) + pad;
                const underlay = document.createElement('div');
                underlay.className = shouldAnimateUnderlay ? 'merge-underlay merge-animate' : 'merge-underlay';
                underlay.style.left = `${left}px`;
                underlay.style.top = `${top}px`;
                underlay.style.width = `${right - left}px`;
                underlay.style.height = `${bottom - top}px`;
                mergeLayer.appendChild(underlay);
                if (shouldAnimateUnderlay) {
                  state.justMergedPairs.delete(key);
                }
              }
              const node = document.createElement('div');
              node.className = 'grid-link';
              node.textContent = isMerged ? '⛓️‍💥' : '🔗';
              node.dataset.a = aId;
              node.dataset.b = bId;
              if (isMerged) {
                node.dataset.merged = '1';
                node.classList.add('merged');
                node.setAttribute('draggable', 'true');
                node.title = 'Ziehen: Zweiertisch verschieben\nKlicken: Verbindung lösen';
                addMergedTableDragHandlers(node);
                enableTouchDragSource(node, () => {
                  const table = getMergedTableDescriptor(aId);
                  if (!table || table.key !== pairKey(aId, bId)) return null;
                  return {
                    type: 'table',
                    anchorId: table.anchorId,
                    partnerId: table.partnerId,
                    label: 'Zweiertisch'
                  };
                });
              }
              node.style.left = `${x}px`;
              node.style.top = `${y}px`;
              layer.appendChild(node);
            });
          }

          function triggerMergeAnimation(aId, bId) {
            if (!els.grid) return;
            if (state.mergeMode === 'forbid') return;
            if (state.seats[aId] === 'TEACHER' || state.seats[bId] === 'TEACHER') return;
            const key = pairKey(aId, bId);
            if (key) {
              if (!state.mergedPairs) state.mergedPairs = new Set();
              state.mergedPairs.add(key);
              if (!state.justMergedPairs) state.justMergedPairs = new Set();
              state.justMergedPairs.add(key);
            }
            markOptimalScoreStale();
            renderSeatLinks();
          }

          function unmergePair(aId, bId) {
            if (!state.mergedPairs) state.mergedPairs = new Set();
            const key = pairKey(aId, bId);
            if (key) {
              state.mergedPairs.delete(key);
              markOptimalScoreStale();
              renderSeatLinks();
            }
          }

          function buildGrid() {
            enforceGridBounds();
            const rows = state.gridRows;
            const cols = state.gridCols;
            els.grid.style.gridTemplateColumns = `repeat(${cols}, minmax(var(--seat-min-width, 80px), 1fr))`;
            els.grid.style.gridTemplateRows = `repeat(${rows}, minmax(var(--seat-min-height, 72px), 1fr))`;
            els.grid.innerHTML = '';
            for (let r = 1; r <= rows; r++) {
              for (let c = 1; c <= cols; c++) {
                const seat = document.createElement('div');
                seat.className = 'seat';
                const id = seatId(r, c);
                seat.dataset.seat = id;
                seat.innerHTML = `<div class="name"></div>`;
                if (state.activeSeats.has(id)) seat.classList.add('active');
                addDropHandlers(seat);
                enableTouchDragSource(seat, () => {
                  if (!seat.classList.contains('active')) return null;
                  if (state.seats[id]) return null;
                  return { type: 'seat', seatId: id, label: 'Sitzplatz' };
                });
                seat.addEventListener('click', () => {
                  const id = seat.dataset.seat;
                  if (!seat.classList.contains('active')) {
                    seat.classList.add('active');
                    state.activeSeats.add(id);
                    markOptimalScoreStale();
                    renderSeatLinks();
                    return;
                  }
                  if (state.seats[id]) {
                    state.seats[id] = null;
                    renderSeats();
                    refreshUnseated();
                  } else {
                    seat.classList.remove('active');
                    state.activeSeats.delete(id);
                    markOptimalScoreStale();
                    renderSeatLinks();
                  }
                });
                seat.addEventListener('dragstart', e => {
                  if (e.target.closest('.seat-content')) return;
                  const isActiveEmpty = seat.classList.contains('active') && !state.seats[id];
                  if (isActiveEmpty) {
                    e.dataTransfer.setData('text/plain', `SEAT:${id}`);
                    e.dataTransfer.effectAllowed = 'move';
                    state.dragSourceSeat = id;
                    state.dragPayloadType = 'seat';
                  } else {
                    e.preventDefault();
                  }
                });
                seat.addEventListener('dragend', () => {
                  if (state.dragPayloadType === 'seat') {
                    state.dragSourceSeat = null;
                    state.dragPayloadType = null;
                  }
                });
                els.grid.appendChild(seat);
              }
            }
            renderSeats();
            updateGridViewportMode();
          }

          function renderSeats(options = {}) {
            removeGradeStudentPortraitOverlay();
            if (!options.skipOptimalMark) {
              markOptimalScoreStale();
            }
            if (els.courseGradePicker && !els.courseGradePicker.hidden) {
              els.courseGradePicker.style.visibility = 'hidden';
              els.courseGradePicker.dataset.positionReady = 'false';
              els.courseGradePicker.setAttribute('aria-hidden', 'true');
            }
            [...els.grid.querySelectorAll('.seat')].forEach(seat => {
              const id = seat.dataset.seat;
              const sid = state.seats[id];
              const nameEl = seat.querySelector('.name');
              seat.classList.toggle('active', state.activeSeats.has(id));
              seat.classList.remove('teacher-seat');
              nameEl.innerHTML = '';
              if (!sid) {
                if (seat.classList.contains('active')) {
                  seat.setAttribute('draggable', 'true');
                  seat.dataset.emptyDraggable = '1';
                } else {
                  seat.removeAttribute('draggable');
                  delete seat.dataset.emptyDraggable;
                }
                return;
              }
              seat.removeAttribute('draggable');
              delete seat.dataset.emptyDraggable;
              const content = document.createElement('div');
              content.className = 'seat-content';
              content.dataset.sid = sid;
              content.dataset.fromSeat = id;
              if (sid === 'TEACHER') {
                seat.classList.add('teacher-seat');
                  appendTeacherSeatContent(content);
                content.setAttribute('draggable', 'true');
                nameEl.appendChild(content);
                addDragHandlers(content);
                return;
              } else {
                const s = state.students.find(x => x.id === sid);
                const label = s ? displayName(s).trim() : '';
                if (!label) {
                  state.seats[id] = null;
                  return;
                }
                if (isCourseSeatplanMode()) {
                  let hasGradePortrait = false;
                  if (isCourseGradeMode()) {
                    const portraitUrl = getGradeStudentPortraitUrl(s);
                    if (portraitUrl) {
                      hasGradePortrait = true;
                      const portrait = document.createElement('img');
                      portrait.className = 'seat-grade-student-portrait';
                      portrait.src = portraitUrl;
                      portrait.alt = '';
                      portrait.dataset.gradeStudentPortraitPreview = '1';
                      portrait.setAttribute('role', 'button');
                      portrait.tabIndex = 0;
                      portrait.setAttribute('aria-label', 'Foto vergrößern');
                      portrait.title = 'Foto vergrößern';
                      portrait.decoding = 'sync';
                      portrait.draggable = false;
                      portrait.addEventListener('pointerdown', event => event.stopPropagation());
                      portrait.addEventListener('click', event => {
                        event.preventDefault();
                        event.stopPropagation();
                        openGradeStudentPortraitOverlay(portrait);
                      });
                      portrait.addEventListener('keydown', event => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        event.stopPropagation();
                        openGradeStudentPortraitOverlay(portrait);
                      });
                      content.appendChild(portrait);
                    } else if (courseHasGradeStudentPortraits()) {
                      hasGradePortrait = true;
                      const portraitPlaceholder = document.createElement('span');
                      portraitPlaceholder.className = 'seat-grade-student-portrait-placeholder';
                      portraitPlaceholder.setAttribute('aria-hidden', 'true');
                      portraitPlaceholder.textContent = '👤︎';
                      content.appendChild(portraitPlaceholder);
                    }
                  }
                  const labelNode = document.createElement('span');
                  labelNode.className = 'seat-grade-name';
                  if (isCourseGradeMode() && String(state.courseGradePickerStudentId || '') === String(sid)) {
                    labelNode.classList.add('is-course-grade-active');
                    content.classList.add('is-course-grade-active');
                  }
                  labelNode.appendChild(createSeatNameLines(s, label, { singleLine: hasGradePortrait }));
                  content.appendChild(labelNode);
                  const gradeControl = createCourseGradeControl(sid, label);
                  if (gradeControl) content.appendChild(gradeControl);
                  content.classList.add('course-grade-seat-content');
                } else {
                  content.appendChild(createSeatNameLines(s, label));
                }
                content.dataset.label = label;
                content.setAttribute('draggable', 'true');
              }
              nameEl.appendChild(content);
              addDragHandlers(content);
              enableTouchDragSource(content, () => {
                const sid = content.dataset.sid;
                if (!sid) return null;
                const fromSeat = content.dataset.fromSeat || null;
                if (fromSeat && state.seats[fromSeat] !== sid) return null;
                return {
                  type: 'assignment',
                  studentId: sid,
                  fromSeat,
                  label: sid === 'TEACHER' ? 'Lehrkraft' : (content.dataset.label || content.textContent || 'Lernende/r')
                };
              });
            });
            updateGridAutoScale();
            scheduleFitSeatTileText();
            renderSeatLinks();
            scheduleCourseGradePickerPosition();
          }

          function addDragHandlers(el) {
            if (el.dataset.dragBound) return;
            if (el.getAttribute('draggable') !== 'true') return;
            el.dataset.dragBound = '1';
            el.addEventListener('dragstart', e => {
              const sid = el.dataset.sid;
              const fromSeat = el.dataset.fromSeat || null;
              if (!sid) { e.preventDefault(); return; }
              if (fromSeat && state.seats[fromSeat] !== sid) { e.preventDefault(); return; }
              e.dataTransfer.setData('text/plain', sid);
              e.dataTransfer.effectAllowed = 'move';
              el.classList.add('dragging');
              const rect = el.getBoundingClientRect();
              const preview = document.createElement('div');
              preview.className = 'drag-preview';
              preview.textContent = el.textContent || '';
              preview.style.width = `${Math.max(rect.width, 90)}px`;
              preview.style.height = `${Math.max(rect.height, 40)}px`;
              document.body.appendChild(preview);
              if (typeof e.dataTransfer.setDragImage === 'function') {
                e.dataTransfer.setDragImage(preview, rect.width / 2, rect.height / 2);
              }
              setTimeout(() => preview.remove(), 0);
              state.dragSourceSeat = fromSeat;
              state.dragPayloadType = 'assignment';
            });
            el.addEventListener('dragend', () => {
              state.dragSourceSeat = null;
              state.dragPayloadType = null;
              el.classList.remove('dragging');
            });
          }

          function addMergedTableDragHandlers(link) {
            if (link.dataset.tableDragBound) return;
            link.dataset.tableDragBound = '1';
            link.addEventListener('dragstart', event => {
              const table = getMergedTableDescriptor(link.dataset.a);
              if (!table || table.key !== pairKey(link.dataset.a, link.dataset.b)) {
                event.preventDefault();
                return;
              }
              event.dataTransfer.setData('text/plain', `TABLE:${table.anchorId}|${table.partnerId}`);
              event.dataTransfer.effectAllowed = 'move';
              state.dragSourceTable = { anchorId: table.anchorId, partnerId: table.partnerId };
              state.dragPayloadType = 'table';
              mergedTableDragClickSuppressedUntil = Date.now() + 500;
              link.classList.add('dragging');
              const preview = createMergedTableDragPreview(table);
              if (typeof event.dataTransfer.setDragImage === 'function') {
                const rect = preview.getBoundingClientRect();
                event.dataTransfer.setDragImage(preview, rect.width / 2, rect.height / 2);
              }
              setTimeout(() => preview.remove(), 0);
            });
            link.addEventListener('dragend', () => {
              clearMergedTableDropPreview();
              state.dragSourceTable = null;
              state.dragSourceSeat = null;
              state.dragPayloadType = null;
              link.classList.remove('dragging');
            });
          }

          function addDropHandlers(seat) {
            seat.addEventListener('dragover', e => {
              e.preventDefault();
              const tablePayload = state.dragPayloadType === 'table' ? state.dragSourceTable : null;
              if (tablePayload) {
                const target = showMergedTableDropPreview(tablePayload, seat.dataset.seat);
                seat.classList.toggle('drag-over', Boolean(target));
                return;
              }
              clearMergedTableDropPreview();
              seat.classList.add('drag-over');
            });
            seat.addEventListener('dragleave', () => {
              seat.classList.remove('drag-over');
              clearMergedTableDropPreview();
            });
            seat.addEventListener('drop', e => {
              e.preventDefault(); seat.classList.remove('drag-over');
              clearMergedTableDropPreview();
              const payload = e.dataTransfer.getData('text/plain') || '';
              const targetId = seat.dataset.seat;
              const sourceSeat = state.dragSourceSeat;
              const dragType = state.dragPayloadType;
              const seatPayload = payload.startsWith('SEAT:') ? payload.slice(5) : null;
              const tableMatch = /^TABLE:([^|]+)\|([^|]+)$/.exec(payload);
              const tablePayload = tableMatch
                ? { anchorId: tableMatch[1], partnerId: tableMatch[2] }
                : null;
              const targetWasActive = seat.classList.contains('active');
              state.dragSourceSeat = null;
              const sourceTable = state.dragSourceTable;
              state.dragSourceTable = null;
              state.dragPayloadType = null;
              const seatDragSource = dragType === 'seat'
                ? (sourceSeat || seatPayload)
                : (!dragType && seatPayload ? seatPayload : null);
              const context = {
                targetSeatEl: seat,
                targetId,
                wasActive: targetWasActive,
              };
              if (dragType === 'table' || (!dragType && tablePayload)) {
                context.tableDragSource = sourceTable || tablePayload;
              } else if (seatDragSource) {
                context.seatDragSourceId = seatDragSource;
              } else if (payload) {
                context.studentId = payload;
                context.sourceSeatId = sourceSeat || null;
              }
              seat.classList.add('drop-anim', 'ripple');
              setTimeout(() => seat.classList.remove('drop-anim', 'ripple'), 450);
              applySeatDropAction(context);
            });
          }

          function applySeatDropAction(opts) {
            if (!opts || !opts.targetSeatEl || !opts.targetId) return false;
            const seatEl = opts.targetSeatEl;
            const targetId = opts.targetId;
            const targetWasActive = !!opts.wasActive;
            const seatDragSourceId = opts.seatDragSourceId || null;
            const tableDragSource = opts.tableDragSource || null;
            const studentId = opts.studentId || null;
            const sourceSeatId = opts.sourceSeatId || null;
            if (tableDragSource) {
              return applyMergedTableDropAction(tableDragSource, targetId);
            }
            if (seatDragSourceId) {
              if (seatDragSourceId === targetId) return false;
              if (targetWasActive) return false;
              if (!state.activeSeats.has(seatDragSourceId)) return false;
              if (state.seats[seatDragSourceId]) return false;
              state.activeSeats.delete(seatDragSourceId);
              const sourceSeatEl = els.grid.querySelector(`[data-seat="${seatDragSourceId}"]`);
              if (sourceSeatEl) {
                sourceSeatEl.classList.remove('active');
                sourceSeatEl.removeAttribute('draggable');
                delete sourceSeatEl.dataset.emptyDraggable;
              }
              seatEl.classList.add('active');
              state.activeSeats.add(targetId);
              seatEl.setAttribute('draggable', 'true');
              seatEl.dataset.emptyDraggable = '1';
              state.seats[targetId] = null;
              state.seats[seatDragSourceId] = null;
              renderSeats();
              return true;
            }
            if (!studentId) return false;
            if (sourceSeatId && sourceSeatId === targetId) return false;
            const prev = state.seats[targetId];
            if (!targetWasActive) {
              seatEl.classList.add('active');
              state.activeSeats.add(targetId);
            }
            if (studentId === 'TEACHER') {
              const prevTeacherSeats = Object.entries(state.seats).filter(([, val]) => val === 'TEACHER').map(([id]) => id);
              for (const key of Object.keys(state.seats)) {
                if (state.seats[key] === 'TEACHER' && key !== sourceSeatId && key !== targetId) {
                  state.seats[key] = null;
                }
              }
              removeMergesInvolving([...prevTeacherSeats, targetId]);
            } else if (prev === 'TEACHER') {
              return false;
            }
            if (sourceSeatId) {
              state.seats[targetId] = studentId;
              if (prev && prev !== studentId) {
                state.seats[sourceSeatId] = prev;
              } else if (targetId !== sourceSeatId) {
                state.seats[sourceSeatId] = null;
                if (!targetWasActive) {
                  const sourceSeatEl = els.grid.querySelector(`[data-seat="${sourceSeatId}"]`);
                  if (sourceSeatEl) {
                    sourceSeatEl.classList.remove('active');
                  }
                  state.activeSeats.delete(sourceSeatId);
                }
              }
            } else {
              state.seats[targetId] = studentId;
            }
            renderSeats();
            refreshUnseated();
            return true;
          }

          function enableTouchDragSource(el, resolver) {
            if (!supportsTouchDrag || !el || el.dataset.touchDragBound) return;
            el.dataset.touchDragBound = '1';
            el.addEventListener('touchstart', e => {
              if (e.touches.length !== 1) return;
              const descriptor = typeof resolver === 'function' ? resolver(e) : null;
              if (!descriptor) return;
              const touch = e.touches[0];
              startTouchDragCandidate(descriptor, touch);
            }, { passive: true });
            el.addEventListener('touchmove', e => {
              if (!touchDragState) return;
              const tracked = findTouchById(e.touches, touchDragState.identifier);
              if (!tracked) return;
              handleTouchMove(tracked);
              if (touchDragState && touchDragState.active) {
                e.preventDefault();
              }
            }, { passive: false });
            const finish = e => {
              if (!touchDragState) return;
              const tracked = findTouchById(e.changedTouches, touchDragState.identifier);
              if (!tracked) return;
              finishTouchDrag(e);
            };
            const cancel = e => {
              if (!touchDragState) return;
              const tracked = findTouchById(e.changedTouches, touchDragState.identifier);
              if (!tracked) return;
              cancelTouchDrag();
            };
            el.addEventListener('touchend', finish, { passive: false });
            el.addEventListener('touchcancel', cancel);
          }

          function startTouchDragCandidate(descriptor, touch) {
            cancelTouchDrag();
            const state = {
              descriptor,
              identifier: touch.identifier,
              startX: touch.clientX,
              startY: touch.clientY,
              currentX: touch.clientX,
              currentY: touch.clientY,
              active: false,
              ghost: null,
              overSeat: null,
              timer: null,
            };
            state.timer = setTimeout(() => beginTouchDrag(state), TOUCH_DRAG_DELAY_MS);
            touchDragState = state;
          }

          function beginTouchDrag(state) {
            if (!state || state !== touchDragState) return;
            state.active = true;
            state.ghost = createTouchGhost(state.descriptor);
            updateTouchDrag(state);
          }

          function handleTouchMove(touch) {
            if (!touchDragState) return;
            touchDragState.currentX = touch.clientX;
            touchDragState.currentY = touch.clientY;
            if (!touchDragState.active) {
              const dx = Math.abs(touch.clientX - touchDragState.startX);
              const dy = Math.abs(touch.clientY - touchDragState.startY);
              if (dx > TOUCH_DRAG_CANCEL_DISTANCE || dy > TOUCH_DRAG_CANCEL_DISTANCE) {
                cancelTouchDrag();
              }
              return;
            }
            updateTouchDrag(touchDragState);
          }

          function updateTouchDrag(state) {
            if (!state) return;
            if (state.ghost) {
              state.ghost.style.transform = `translate(${state.currentX + 14}px, ${state.currentY + 14}px)`;
            }
            const seat = findSeatAtPoint(state.currentX, state.currentY);
            if (seat !== state.overSeat) {
              if (state.overSeat) state.overSeat.classList.remove('drag-over');
              state.overSeat = seat;
              if (state.descriptor?.type === 'table') {
                const target = seat && showMergedTableDropPreview(state.descriptor, seat.dataset.seat);
                if (seat) seat.classList.toggle('drag-over', Boolean(target));
              } else if (seat) {
                clearMergedTableDropPreview();
                seat.classList.add('drag-over');
              } else {
                clearMergedTableDropPreview();
              }
            }
          }

          function finishTouchDrag(e) {
            if (!touchDragState) return;
            const state = touchDragState;
            const descriptor = state.descriptor;
            const seatEl = state.overSeat;
            const wasActive = seatEl ? seatEl.classList.contains('active') : false;
            const context = seatEl ? buildTouchDropContext(descriptor, seatEl, wasActive) : null;
            const wasActiveDrag = state.active;
            if (wasActiveDrag && descriptor?.type === 'table') {
              mergedTableDragClickSuppressedUntil = Date.now() + 500;
            }
            cancelTouchDrag();
            if (!wasActiveDrag) return;
            if (e) e.preventDefault();
            if (context) {
              applySeatDropAction(context);
            }
          }

          function cancelTouchDrag() {
            if (!touchDragState) return;
            if (touchDragState.timer) {
              clearTimeout(touchDragState.timer);
            }
            if (touchDragState.overSeat) {
              touchDragState.overSeat.classList.remove('drag-over');
            }
            clearMergedTableDropPreview();
            if (touchDragState.ghost) {
              touchDragState.ghost.remove();
            }
            touchDragState = null;
          }

          function buildTouchDropContext(descriptor, seatEl, wasActive) {
            if (!descriptor || !seatEl) return null;
            const seatId = seatEl.dataset.seat;
            if (!seatId) return null;
            const ctx = { targetSeatEl: seatEl, targetId: seatId, wasActive };
            if (descriptor.type === 'seat') {
              ctx.seatDragSourceId = descriptor.seatId;
            } else if (descriptor.type === 'table') {
              ctx.tableDragSource = {
                anchorId: descriptor.anchorId,
                partnerId: descriptor.partnerId
              };
            } else if (descriptor.type === 'assignment') {
              ctx.studentId = descriptor.studentId;
              ctx.sourceSeatId = descriptor.fromSeat || null;
            } else {
              return null;
            }
            return ctx;
          }

          function findSeatAtPoint(x, y) {
            const el = document.elementFromPoint(x, y);
            if (!el) return null;
            return el.closest ? el.closest('.seat') : null;
          }

          function findTouchById(touchList, id) {
            if (!touchList || id === undefined || id === null) return null;
            for (let i = 0; i < touchList.length; i++) {
              const touch = touchList.item(i);
              if (touch?.identifier === id) return touch;
            }
            return null;
          }

          function createTouchGhost(descriptor) {
            if (descriptor?.type === 'table') {
              const table = getMergedTableDescriptor(descriptor.anchorId);
              if (table && table.partnerId === descriptor.partnerId) {
                return createMergedTableDragPreview(table, { touch: true });
              }
            }
            const ghost = document.createElement('div');
            ghost.className = 'touch-drag-ghost';
            const fallback = descriptor?.type === 'seat' ? 'Sitzplatz' : 'Ziehen';
            ghost.textContent = descriptor?.label || fallback;
            document.body.appendChild(ghost);
            return ghost;
          }

          function detectDelimiter(s) {
            const candidates = [';', ',', '\t'];
            const lines = String(s || '')
              .split(/\r?\n/)
              .map(line => String(line || ''))
              .filter(line => line.trim() && !/^sep\s*=/.test(line.trim().toLowerCase()))
              .slice(0, 8);
            let best = ';';
            let bestScore = -1;
            candidates.forEach((candidate) => {
              const pattern = candidate === '\t' ? /\t/g : new RegExp(`\\${candidate}`, 'g');
              const score = lines.reduce((sum, line) => sum + ((line.match(pattern) || []).length), 0);
              if (score > bestScore) {
                best = candidate;
                bestScore = score;
              }
            });
            return best;
          }
          function parseCSV(text) {
            const delim = detectDelimiter(text); state.delim = delim;
            const maxRows = FILE_LIMITS.CSV_MAX_ROWS;
            const maxColumns = FILE_LIMITS.CSV_MAX_COLUMNS;
            const maxCellChars = FILE_LIMITS.CSV_MAX_CELL_CHARS;
            const rows = [];
            let i = 0, cur = '', inQ = false; const out = [];
            const push = () => {
              if (cur.length > maxCellChars) throw new Error(`CSV-Zelle ist zu lang: maximal ${maxCellChars} Zeichen.`);
              if (out.length >= maxColumns) throw new Error(`CSV enthält zu viele Spalten: maximal ${maxColumns}.`);
              out.push(cur);
              cur = '';
            };
            const flush = () => {
              if (rows.length >= maxRows) throw new Error(`CSV enthält zu viele Zeilen: maximal ${maxRows}.`);
              rows.push(out.slice());
              out.length = 0;
            };
            while (i < text.length) {
              const ch = text[i++];
              if (ch === '"') {
                if (inQ && text[i] == '"') { cur += '"'; i++; }
                else inQ = !inQ;
              } else if (ch === delim && !inQ) { push(); }
              else if ((ch === '\n') && !inQ) { push(); flush(); }
              else if ((ch === '\r') && !inQ) { }
              else {
                cur += ch;
                if (cur.length > maxCellChars) throw new Error(`CSV-Zelle ist zu lang: maximal ${maxCellChars} Zeichen.`);
              }
            }
            if (cur.length > 0 || out.length > 0) { push(); flush(); }
            return rows;
          }

          function normalizeCsvCell(value) {
            return String(value ?? '')
              .replace(/\uFEFF/g, '')
              .trim();
          }

          function normalizeCsvHeader(value) {
            return normalizeCsvCell(value).toLocaleLowerCase('de');
          }

          function splitCombinedStudentName(value) {
            const combined = normalizeCsvCell(value);
            if (!combined) return { first: '', last: '' };
            if (combined.includes(',')) {
              const [last, first] = combined.split(',');
              return {
                first: normalizeCsvCell(first),
                last: normalizeCsvCell(last),
              };
            }
            const parts = combined.split(/\s+/).filter(Boolean);
            return {
              first: normalizeCsvCell(parts.shift() || ''),
              last: normalizeCsvCell(parts.join(' ')),
            };
          }

          function resolveStudentColumnIndexes(headers, rows) {
            const normalizedHeaders = Array.isArray(headers) ? headers.map(normalizeCsvHeader) : [];
            const findIndex = aliases => normalizedHeaders.findIndex(cell => aliases.includes(cell));
            const lastIndex = findIndex(['nachname', 'name', 'surname', 'last', 'lastname', 'familienname']);
            const firstIndex = findIndex(['vorname', 'firstname', 'first', 'givenname', 'rufname']);
            const combinedIndex = findIndex(['schüler', 'schueler', 'schülername', 'schuelername', 'student', 'lernende', 'lernender']);
            if (lastIndex >= 0 || firstIndex >= 0 || combinedIndex >= 0) {
              return { lastIndex, firstIndex, combinedIndex };
            }
            const sampleRow = Array.isArray(rows)
              ? rows.find(row => Array.isArray(row) && row.some(cell => normalizeCsvCell(cell)))
              : null;
            const fallbackOffset = normalizedHeaders[0] === '' && normalizedHeaders.length >= 3 ? 1 : 0;
            if (sampleRow && sampleRow.length >= fallbackOffset + 2) {
              return { lastIndex: fallbackOffset, firstIndex: fallbackOffset + 1, combinedIndex: -1 };
            }
            if (sampleRow && sampleRow.length >= 3) {
              return { lastIndex: 1, firstIndex: 2, combinedIndex: -1 };
            }
            return { lastIndex: 0, firstIndex: 1, combinedIndex: -1 };
          }

          function readStudents(rows, headers = []) {
            const { lastIndex, firstIndex, combinedIndex } = resolveStudentColumnIndexes(headers, rows);
            const students = [];
            for (const r of rows) {
              let first = '';
              let last = '';
              if (lastIndex >= 0 || firstIndex >= 0) {
                last = normalizeCsvCell(r?.[lastIndex] || '');
                first = normalizeCsvCell(r?.[firstIndex] || '');
              }
              if ((!last && !first) && combinedIndex >= 0) {
                const parsed = splitCombinedStudentName(r?.[combinedIndex] || '');
                first = parsed.first;
                last = parsed.last;
              }
              if (last || first) {
                const id = String(students.length + 1).padStart(2, '0');
                students.push({
                  id,
                  first,
                  last,
                  performanceFlair: '',
                  buddies: [],
                  foes: [],
                  prefersAlone: false
                });
              }
            }
            return students;
          }

          function buildPreferenceIndex(studentById) {
            const buddySetById = new Map();
            const foeSetById = new Map();
            const genderById = new Map();
            const incomingFoesById = new Map();
            if (studentById && typeof studentById.forEach === 'function') {
              studentById.forEach((student, sid) => {
                if (!sid) return;
                const buddies = getBuddyList(student);
                buddySetById.set(sid, new Set(buddies.filter(Boolean)));

                const foes = Array.isArray(student?.foes) ? student.foes : [];
                const foeSet = new Set(foes.filter(Boolean));
                foeSetById.set(sid, foeSet);
                foeSet.forEach(fid => {
                  if (!fid) return;
                  if (!incomingFoesById.has(fid)) incomingFoesById.set(fid, new Set());
                  incomingFoesById.get(fid).add(sid);
                });

                genderById.set(sid, genderCode(student));
              });
            }
            const allFoesById = new Map();
            if (studentById && typeof studentById.forEach === 'function') {
              studentById.forEach((student, sid) => {
                const outgoing = foeSetById.get(sid) || new Set();
                const incoming = incomingFoesById.get(sid) || new Set();
                if (!outgoing.size && !incoming.size) {
                  allFoesById.set(sid, new Set());
                  return;
                }
                if (!incoming.size) { allFoesById.set(sid, outgoing); return; }
                if (!outgoing.size) { allFoesById.set(sid, incoming); return; }
                const union = new Set(outgoing);
                incoming.forEach(x => union.add(x));
                allFoesById.set(sid, union);
              });
            }
            return { buddySetById, foeSetById, incomingFoesById, allFoesById, genderById };
          }

          function createConflictCache(activeSet, studentById, mergedPairs = new Set(), options = {}) {
            const activeIds = Array.isArray(options.activeIds)
              ? options.activeIds
              : (activeSet && typeof activeSet.forEach === 'function')
                ? Array.from(activeSet)
                : [];
            const activeHas = (activeSet && typeof activeSet.has === 'function') ? activeSet : new Set(activeIds);

            const seatCoords = new Map();
            activeIds.forEach(seatIdStr => {
              const [r, c] = (seatIdStr || '').split('-').map(Number);
              if (Number.isFinite(r) && Number.isFinite(c)) seatCoords.set(seatIdStr, { r, c });
            });

            const activeRows = Array.isArray(options.activeRows) ? options.activeRows : getActiveRows(activeHas);
            const rowIndex = new Map();
            activeRows.forEach((row, idx) => { rowIndex.set(row, idx); });

            const seatRowIndex = new Map();
            seatCoords.forEach((coords, seatIdStr) => {
              const idx = rowIndex.get(coords.r);
              if (idx !== undefined) seatRowIndex.set(seatIdStr, idx);
            });

            const adjacentPairs = [];
            activeIds.forEach(seatIdStr => {
              const coords = seatCoords.get(seatIdStr);
              if (!coords) return;
              const right = seatId(coords.r, coords.c + 1);
              if (activeHas.has(right)) {
                const key = pairKey(seatIdStr, right);
                const mergeFactor = key && mergedPairs instanceof Set && mergedPairs.has(key) ? 2 : 1;
                adjacentPairs.push([seatIdStr, right, mergeFactor]);
              }
              const down = seatId(coords.r + 1, coords.c);
              if (activeHas.has(down)) {
                const key = pairKey(seatIdStr, down);
                const mergeFactor = key && mergedPairs instanceof Set && mergedPairs.has(key) ? 2 : 1;
                adjacentPairs.push([seatIdStr, down, mergeFactor]);
              }
            });

            const teacherDistanceMap = options.teacherDistanceMap instanceof Map ? options.teacherDistanceMap : getTeacherDistanceMap();
            const teacherDistanceWanted = options.teacherDistanceWanted instanceof Set
              ? options.teacherDistanceWanted
              : new Set(Array.from(teacherDistanceMap.keys()));
            const genderAlternate = (typeof options.genderAlternate === 'boolean')
              ? options.genderAlternate
              : !!state.conditions?.genderAlternation;
            const genderMode = normalizeGenderMode(options.genderMode ?? state.conditions?.genderMode);
            const genderMixWeight = normalizeGenderMixWeight(options.genderMixWeight ?? state.conditions?.genderMixWeight);

            return {
              activeIds,
              activeHas,
              seatCoords,
              activeRows,
              rowIndex,
              seatRowIndex,
              adjacentPairs,
              mergedPairs,
              teacherDistanceWanted,
              genderAlternate,
              genderMode,
              genderMixWeight,
              ...buildPreferenceIndex(studentById),
            };
          }

          function calculateGenderMixingPenalty(map, cache) {
            const empty = { total: 0, byStudent: new Map() };
            if (!(map instanceof Map) || !cache || cache.genderMode !== GENDER_MODE_MIXED) return empty;
            const factor = getGenderMixWeightFactor(cache.genderMixWeight);
            const byStudent = new Map();
            const add = (studentIds, amount, detail) => {
              const ids = Array.from(new Set(studentIds.filter(Boolean)));
              if (!ids.length || !amount) return;
              const share = amount / ids.length;
              ids.forEach(studentId => {
                const entry = byStudent.get(studentId) || { penalty: 0, runs: [], blocks: 0 };
                entry.penalty += share;
                if (detail?.type === 'run') entry.runs.push(detail.length);
                if (detail?.type === 'block') entry.blocks += 1;
                byStudent.set(studentId, entry);
              });
            };
            const occupantAt = (row, col) => {
              const seat = seatId(row, col);
              if (!cache.activeHas.has(seat)) return null;
              const studentId = map.get(seat);
              if (!studentId || studentId === 'TEACHER' || !cache.genderById.get(studentId)) return null;
              return { seat, studentId, gender: cache.genderById.get(studentId) };
            };
            const scanRuns = (fixed, horizontal) => {
              const coords = cache.activeIds
                .map(id => cache.seatCoords.get(id))
                .filter(coords => coords && (horizontal ? coords.r === fixed : coords.c === fixed))
                .sort((a, b) => (horizontal ? a.c - b.c : a.r - b.r));
              let run = [];
              const flush = () => {
                if (run.length > 3) {
                  const penalty = Math.pow(run.length - 3, 2) * factor;
                  add(run.map(entry => entry.studentId), penalty, { type: 'run', length: run.length });
                }
                run = [];
              };
              let previousAxis = null;
              let previousGender = null;
              coords.forEach(coords => {
                const axis = horizontal ? coords.c : coords.r;
                const entry = occupantAt(coords.r, coords.c);
                if (!entry || (previousAxis !== null && axis !== previousAxis + 1) || (run.length && entry.gender !== previousGender)) {
                  flush();
                }
                if (entry) {
                  run.push(entry);
                  previousGender = entry.gender;
                }
                previousAxis = axis;
              });
              flush();
            };

            const rows = [...new Set(cache.activeIds.map(id => cache.seatCoords.get(id)?.r).filter(Number.isFinite))];
            const cols = [...new Set(cache.activeIds.map(id => cache.seatCoords.get(id)?.c).filter(Number.isFinite))];
            rows.forEach(row => scanRuns(row, true));
            cols.forEach(col => scanRuns(col, false));

            cache.activeIds.forEach(seat => {
              const coords = cache.seatCoords.get(seat);
              if (!coords) return;
              const entries = [
                occupantAt(coords.r, coords.c),
                occupantAt(coords.r, coords.c + 1),
                occupantAt(coords.r + 1, coords.c),
                occupantAt(coords.r + 1, coords.c + 1),
              ];
              if (entries.some(entry => !entry)) return;
              if (!entries.every(entry => entry.gender === entries[0].gender)) return;
              add(entries.map(entry => entry.studentId), 0.5 * factor, { type: 'block' });
            });

            let total = 0;
            byStudent.forEach(entry => { total += entry.penalty; });
            return { total, byStudent };
          }

          function countConflicts(map, activeSet, studentById, mergedPairs = new Set(), cache = null) {
            if (!(map instanceof Map)) return 0;
            const cached = cache && cache.seatCoords && cache.adjacentPairs
              ? cache
              : createConflictCache(activeSet, studentById, mergedPairs);

            let n = 0;
            const genderPenalty = 1;
            const foeDistancePenalty = 0.2;
            const buddyBonusOneWay = BUDDY_ADJACENT_BONUS_ONE_WAY;
            const aloneNeighborPenalty = ALONE_NEIGHBOR_PENALTY;

            const seatByStudent = new Map();
            let teacherSeatId = null;
            for (const [seatIdStr, sid] of map) {
              if (sid === 'TEACHER') {
                teacherSeatId = seatIdStr;
              } else if (sid) {
                seatByStudent.set(sid, seatIdStr);
              }
            }

            const teacherCoords = teacherSeatId ? cached.seatCoords.get(teacherSeatId) : null;
            const teacherRowIdx = (teacherCoords && cached.rowIndex.has(teacherCoords.r))
              ? cached.rowIndex.get(teacherCoords.r)
              : null;
            if (teacherRowIdx !== null && cached.teacherDistanceWanted && cached.teacherDistanceWanted.size) {
              cached.teacherDistanceWanted.forEach(studentId => {
                const seatIdStr = seatByStudent.get(studentId);
                if (!seatIdStr) return;
                const seatRowIdx = cached.seatRowIndex.get(seatIdStr);
                if (seatRowIdx === undefined) return;
                const dist = Math.abs(seatRowIdx - teacherRowIdx);
                if (dist >= 3) n += 3;
                else if (dist === 2) n += 1;
              });
            }

            for (let i = 0; i < cached.adjacentPairs.length; i++) {
              const [aSeat, bSeat, mergeFactorRaw] = cached.adjacentPairs[i];
              const aId = map.get(aSeat);
              const bId = map.get(bSeat);
              if (!aId || !bId) continue;
              if (aId === 'TEACHER' || bId === 'TEACHER') continue;
              const aStudent = studentById.get(aId);
              const bStudent = studentById.get(bId);
              if (!aStudent || !bStudent) continue;

              if (cached.genderAlternate) {
                const gA = cached.genderById.get(aId);
                const gB = cached.genderById.get(bId);
                if (gA && gB && gA === gB) n += genderPenalty;
              }

              const mergeFactor = Number.isFinite(mergeFactorRaw) ? mergeFactorRaw : 1;
              const alonePenalty = aloneNeighborPenalty * mergeFactor;
              if (studentById.get(aId)?.prefersAlone) n += alonePenalty;
              if (studentById.get(bId)?.prefersAlone) n += alonePenalty;
              const foesA = cached.foeSetById.get(aId);
              const foesB = cached.foeSetById.get(bId);
              const aFoeB = (foesA instanceof Set && foesA.has(bId));
              const bFoeA = (foesB instanceof Set && foesB.has(aId));
              if (aFoeB) n += 4 * mergeFactor;
              if (bFoeA) n += 4 * mergeFactor;
              if (aFoeB || bFoeA) {
                continue;
              }

              const aLikes = cached.buddySetById.get(aId)?.has(bId) || false;
              const bLikes = cached.buddySetById.get(bId)?.has(aId) || false;
              if (aLikes) n -= mergeFactor * buddyBonusOneWay;
              if (bLikes) n -= mergeFactor * buddyBonusOneWay;
            }

            for (const [sid, seatIdStr] of seatByStudent.entries()) {
              const buddies = cached.buddySetById.get(sid);
              if (buddies instanceof Set && buddies.size) {
                const a = cached.seatCoords.get(seatIdStr);
                if (a) {
                  for (const buddyId of buddies) {
                    const buddySeat = seatByStudent.get(buddyId);
                    if (!buddySeat) continue;
                    const b = cached.seatCoords.get(buddySeat);
                    if (!b) continue;
                    const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                    if (dist < 2 || dist > 3) continue;
                    const foesA = cached.foeSetById.get(sid);
                    const foesB = cached.foeSetById.get(buddyId);
                    const blocked = (foesA instanceof Set && foesA.has(buddyId))
                      || (foesB instanceof Set && foesB.has(sid));
                    if (blocked) continue;
                    const factor = foeDistanceEffectFactor(a, b, cached.activeHas);
                    n -= scaledBuddyDistance23(BUDDY_DISTANCE_BASE_BONUS_ONE_WAY, dist) * factor;
                  }
                }
              }

              const foes = cached.foeSetById.get(sid);
              if (!(foes instanceof Set) || !foes.size) continue;
              const a = cached.seatCoords.get(seatIdStr);
              if (!a) continue;
              for (const foeId of foes) {
                const foeSeat = seatByStudent.get(foeId);
                if (!foeSeat) continue;
                const b = cached.seatCoords.get(foeSeat);
                if (!b) continue;
                const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                const factor = foeDistanceEffectFactor(a, b, cached.activeHas);
                if (dist === 2) n += 1 * factor;
                else n += scaledDistance34(foeDistancePenalty, dist) * factor;
              }
            }

            if (cached.genderMode === GENDER_MODE_MIXED) {
              n += calculateGenderMixingPenalty(map, cached).total;
            }

            return n;
          }

          function computeIndividualScoresForMap(map, activeIds, studentById, mergedPairs = new Set(), cache = null) {
            const scores = new Map();
            if (!(map instanceof Map)) return scores;
            const activeSet = new Set(activeIds);
            const cached = cache && cache.seatCoords && cache.adjacentPairs
              ? cache
              : createConflictCache(activeSet, studentById, mergedPairs, { activeIds });

            const seatByStudent = new Map();
            let teacherSeatId = null;
            for (const [seatIdStr, sid] of map) {
              if (sid === 'TEACHER') {
                teacherSeatId = seatIdStr;
              } else if (sid) {
                seatByStudent.set(sid, seatIdStr);
                scores.set(sid, 0);
              }
            }

            const teacherCoords = teacherSeatId ? cached.seatCoords.get(teacherSeatId) : null;
            const teacherRowIdx = (teacherCoords && cached.rowIndex.has(teacherCoords.r))
              ? cached.rowIndex.get(teacherCoords.r)
              : null;

            if (teacherRowIdx !== null && cached.teacherDistanceWanted && cached.teacherDistanceWanted.size) {
              cached.teacherDistanceWanted.forEach(studentId => {
                const seatIdStr = seatByStudent.get(studentId);
                if (!seatIdStr) return;
                const seatRowIdx = cached.seatRowIndex.get(seatIdStr);
                if (seatRowIdx === undefined) return;
                const dist = Math.abs(seatRowIdx - teacherRowIdx);
                let add = 0;
                if (dist >= 3) add = 3;
                else if (dist === 2) add = 1;
                if (add) scores.set(studentId, (scores.get(studentId) || 0) + add);
              });
            }

            const genderPenalty = 1;
            const buddyBonusOneWay = BUDDY_ADJACENT_BONUS_ONE_WAY;
            const aloneNeighborPenalty = ALONE_NEIGHBOR_PENALTY;

            for (let i = 0; i < cached.adjacentPairs.length; i++) {
              const [aSeat, bSeat, mergeFactorRaw] = cached.adjacentPairs[i];
              const aId = map.get(aSeat);
              const bId = map.get(bSeat);
              if (!aId || !bId) continue;
              if (aId === 'TEACHER' || bId === 'TEACHER') continue;

              const mergeFactor = Number.isFinite(mergeFactorRaw) ? mergeFactorRaw : 1;
              const alonePenalty = aloneNeighborPenalty * mergeFactor;
              if (studentById.get(aId)?.prefersAlone) {
                scores.set(aId, (scores.get(aId) || 0) + alonePenalty);
              }
              if (studentById.get(bId)?.prefersAlone) {
                scores.set(bId, (scores.get(bId) || 0) + alonePenalty);
              }

              if (cached.genderAlternate) {
                const gA = cached.genderById.get(aId);
                const gB = cached.genderById.get(bId);
                if (gA && gB && gA === gB) {
                  const add = genderPenalty / 2;
                  scores.set(aId, (scores.get(aId) || 0) + add);
                  scores.set(bId, (scores.get(bId) || 0) + add);
                }
              }

              const foesA = cached.foeSetById.get(aId);
              const foesB = cached.foeSetById.get(bId);
              const aFoeB = (foesA instanceof Set && foesA.has(bId));
              const bFoeA = (foesB instanceof Set && foesB.has(aId));
              if (aFoeB) {
                const add = 4 * mergeFactor;
                scores.set(aId, (scores.get(aId) || 0) + add);
              }
              if (bFoeA) {
                const add = 4 * mergeFactor;
                scores.set(bId, (scores.get(bId) || 0) + add);
              }
              if (aFoeB || bFoeA) {
                continue;
              }

              const aLikes = cached.buddySetById.get(aId)?.has(bId) || false;
              const bLikes = cached.buddySetById.get(bId)?.has(aId) || false;
              if (aLikes) {
                scores.set(aId, (scores.get(aId) || 0) - mergeFactor * buddyBonusOneWay);
              }
              if (bLikes) {
                scores.set(bId, (scores.get(bId) || 0) - mergeFactor * buddyBonusOneWay);
              }
            }

            for (const [sid, seatIdStr] of seatByStudent.entries()) {
              const buddies = cached.buddySetById.get(sid);
              if (buddies instanceof Set && buddies.size) {
                const a = cached.seatCoords.get(seatIdStr);
                if (a) {
                  for (const buddyId of buddies) {
                    if (!buddyId) continue;
                    const buddySeat = seatByStudent.get(buddyId);
                    if (!buddySeat) continue;
                    const b = cached.seatCoords.get(buddySeat);
                    if (!b) continue;
                    const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                    if (dist < 2 || dist > 3) continue;
                    const foesA = cached.foeSetById.get(sid);
                    const foesB = cached.foeSetById.get(buddyId);
                    const blocked = (foesA instanceof Set && foesA.has(buddyId))
                      || (foesB instanceof Set && foesB.has(sid));
                    if (blocked) continue;
                    const factor = foeDistanceEffectFactor(a, b, cached.activeHas);
                    const add = scaledBuddyDistance23(BUDDY_DISTANCE_BASE_BONUS_ONE_WAY, dist) * factor;
                    if (add) {
                      scores.set(sid, (scores.get(sid) || 0) - add);
                    }
                  }
                }
              }

              const foes = cached.foeSetById.get(sid);
              if (!(foes instanceof Set) || !foes.size) continue;
              const a = cached.seatCoords.get(seatIdStr);
              if (!a) continue;
              for (const foeId of foes) {
                if (!foeId) continue;
                const foeSeat = seatByStudent.get(foeId);
                if (!foeSeat) continue;
                const b = cached.seatCoords.get(foeSeat);
                if (!b) continue;
                const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                const factor = foeDistanceEffectFactor(a, b, cached.activeHas);
                let add = 0;
                if (dist === 2) add = 1 * factor;
                else add = scaledDistance34(0.2, dist) * factor;
                if (add) {
                  scores.set(sid, (scores.get(sid) || 0) + add);
                }
              }
            }

            if (cached.genderMode === GENDER_MODE_MIXED) {
              calculateGenderMixingPenalty(map, cached).byStudent.forEach((entry, studentId) => {
                scores.set(studentId, (scores.get(studentId) || 0) + entry.penalty);
              });
            }

            return scores;
          }

          function cloneSeatMap(map) {
            const next = new Map();
            map.forEach((val, key) => { next.set(key, val); });
            return next;
          }

          function createSeededRandom(seed) {
            let h = seed >>> 0;
            return function () {
              h = Math.imul(h ^ (h >>> 15), 1 | h);
              h ^= h + Math.imul(h ^ (h >>> 7), 61 | h);
              return ((h ^ (h >>> 14)) >>> 0) / 4294967296;
            };
          }

          function shuffleInPlace(arr, rng) {
            const randomFn = (typeof rng === 'function') ? rng : Math.random;
            for (let i = arr.length - 1; i > 0; i--) {
              const j = Math.floor(randomFn() * (i + 1));
              if (j !== i) {
                const tmp = arr[i];
                arr[i] = arr[j];
                arr[j] = tmp;
              }
            }
            return arr;
          }

          function randomizeSeatMap(map, mutableSeats, rng) {
            const next = cloneSeatMap(map);
            const seatCount = Array.isArray(mutableSeats) ? mutableSeats.length : 0;
            if (!seatCount) return next;
            const pool = [];
            for (let i = 0; i < seatCount; i++) {
              const seatId = mutableSeats[i];
              const sid = next.get(seatId);
              if (sid && sid !== 'TEACHER') pool.push(sid);
              next.set(seatId, null);
            }
            const seats = mutableSeats.slice();
            shuffleInPlace(pool, rng);
            shuffleInPlace(seats, rng);
            const len = Math.min(pool.length, seats.length);
            for (let i = 0; i < len; i++) {
              next.set(seats[i], pool[i]);
            }
            return next;
          }

          function perturbSeatMap(map, seats, rng, swaps = 20) {
            const next = cloneSeatMap(map);
            const seatCount = Array.isArray(seats) ? seats.length : 0;
            if (seatCount < 2) return next;
            const randomFn = (typeof rng === 'function') ? rng : Math.random;
            const k = Math.max(1, Math.floor(swaps));
            for (let i = 0; i < k; i++) {
              const aIdx = Math.floor(randomFn() * seatCount);
              let bIdx = Math.floor(randomFn() * seatCount);
              if (bIdx === aIdx) { bIdx = (bIdx + 1) % seatCount; }
              const seatA = seats[aIdx];
              const seatB = seats[bIdx];
              const aVal = next.get(seatA);
              const bVal = next.get(seatB);
              next.set(seatA, bVal || null);
              next.set(seatB, aVal || null);
            }
            return next;
          }

          function optimizeSeatMapWithAnnealing(initialMap, activeIds, studentById, lockedSeatIds = new Set(), options = {}) {
            const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            const timeLimitMs = Math.max(50, options.timeLimitMs || 4000);
            const progressCb = (typeof options.onProgress === 'function') ? options.onProgress : null;
            const randomFn = (typeof options.randomFn === 'function') ? options.randomFn : Math.random;
            const startTs = nowMs();
            const activeSet = new Set(activeIds);
            const mergedPairs = state.mergedPairs || new Set();
            const teacherDistanceMap = getTeacherDistanceMap();
            const teacherDistanceWanted = new Set(Array.from(teacherDistanceMap.keys()));
            const genderAlternate = !!state.conditions?.genderAlternation;
            const conflictCache = createConflictCache(activeSet, studentById, mergedPairs, {
              activeIds,
              genderAlternate,
              teacherDistanceMap,
              teacherDistanceWanted,
            });
            const costOf = (map) => countConflicts(map, activeSet, studentById, mergedPairs, conflictCache);
            let current = cloneSeatMap(initialMap);
            let currentCost = costOf(current);
            let best = cloneSeatMap(current);
            let bestCost = currentCost;
            const mutableSeats = activeIds.filter(id => !lockedSeatIds.has(id));
            const mutableSeatSet = new Set(mutableSeats);
            if (mutableSeats.length < 2) {
              if (progressCb) progressCb(1, 0, bestCost, true);
              return { map: current, bestCost: bestCost, timeLimitHit: false, elapsedMs: 0 };
            }
            const seatCoords = conflictCache.seatCoords;
            const neighborMap = new Map();
            activeIds.forEach(seatId => {
              const coords = seatCoords.get(seatId);
              if (!coords) return;
              const { r, c } = coords;
              const cand = [`${r - 1}-${c}`, `${r + 1}-${c}`, `${r}-${c - 1}`, `${r}-${c + 1}`];
              neighborMap.set(seatId, cand.filter(n => activeSet.has(n)));
            });
            const maxSeatDegree = Math.max(0, ...mutableSeats.map(id => (neighborMap.get(id) || []).length));
            const teacherSeatId = [...initialMap.entries()].find(([, val]) => val === 'TEACHER')?.[0] || null;
            const teacherCoords = teacherSeatId ? seatCoords.get(teacherSeatId) : null;
            const teacherRowIdx = (teacherCoords && conflictCache.rowIndex.has(teacherCoords.r))
              ? conflictCache.rowIndex.get(teacherCoords.r)
              : null;

            const startTemp = Math.max(2.5, (mutableSeats.length / 2));
            const endTemp = 0.1;
            let timeLimitHit = false;
            let lastProgressTs = startTs;
            let lastBestTs = startTs;
            let iter = 0;
            let occupiedMutable = [];
            let hotPool = [];

            const refreshHotPool = () => {
              occupiedMutable = mutableSeats.filter(id => current.get(id));
              const weights = new Map();
              const bump = (seatId, w) => {
                if (!seatId || lockedSeatIds.has(seatId)) return;
                weights.set(seatId, (weights.get(seatId) || 0) + w);
              };
              const seatByStudent = new Map();
              current.forEach((sid, seatId) => {
                if (sid && sid !== 'TEACHER') seatByStudent.set(sid, seatId);
              });
              current.forEach((sid, seatId) => {
                if (!sid || sid === 'TEACHER') return;
                const student = studentById.get(sid);
                if (!student) return;

                if (teacherSeatId && teacherRowIdx !== null && teacherDistanceWanted.has(sid)) {
                  const seatRowIdx = conflictCache.seatRowIndex.get(seatId);
                  if (seatRowIdx !== undefined) {
                    const dist = Math.abs(seatRowIdx - teacherRowIdx);
                    if (dist >= 3) bump(seatId, 5);
                    else if (dist === 2) bump(seatId, 2);
                  }
                }

                const neighbors = neighborMap.get(seatId) || [];
                for (const nb of neighbors) {
                  const occ = current.get(nb);
                  if (!occ || occ === 'TEACHER') continue;
                  const other = studentById.get(occ);
                  if (!other) continue;
                  const mergedKey = pairKey(seatId, nb);
                  const mergeFactor = mergedKey && mergedPairs instanceof Set && mergedPairs.has(mergedKey) ? 2 : 1;
                  if (hasFoePreference(student, occ)) {
                    bump(seatId, 6 * mergeFactor);
                  }
                  if (hasFoePreference(other, sid)) {
                    bump(nb, 6 * mergeFactor);
                  } else if (genderAlternate) {
                    const gA = genderCode(student);
                    const gB = genderCode(other);
                    if (gA && gB && gA === gB) {
                      bump(seatId, 1);
                      bump(nb, 1);
                    }
                  }
                }

                const foes = Array.isArray(student.foes) ? student.foes : [];
                for (const foeId of foes) {
                  const otherSeat = seatByStudent.get(foeId);
                  if (!otherSeat) continue;
                  const a = seatCoords.get(seatId);
                  const b = seatCoords.get(otherSeat);
                  if (!a || !b) continue;
                  const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                  if (dist > 0 && dist < 3) {
                    bump(seatId, 1);
                    bump(otherSeat, 1);
                  }
                }
              });

              hotPool = [];
              weights.forEach((w, seatId) => {
                const repeats = Math.min(12, Math.max(1, Math.round(w)));
                for (let i = 0; i < repeats; i++) hotPool.push(seatId);
              });
              if (!hotPool.length) {
                hotPool = occupiedMutable.slice();
              }
            };

            refreshHotPool();

            while (true) {
              const now = nowMs();
              const elapsed = now - startTs;
              if (elapsed >= timeLimitMs) {
                timeLimitHit = true;
                break;
              }
              iter++;

              if (progressCb && (now - lastProgressTs) >= 120) {
                const pct = Math.min(1, elapsed / timeLimitMs);
                progressCb(pct, elapsed, bestCost);
                lastProgressTs = now;
              }

              if (iter % 180 === 0) {
                refreshHotPool();
              }

              if (!occupiedMutable.length) break;

              const t = Math.min(1, elapsed / timeLimitMs);
              const temp = startTemp * Math.pow(endTemp / startTemp, t);

              const pickFromHot = hotPool.length && randomFn() < 0.85;
              const pool = pickFromHot ? hotPool : occupiedMutable;
              const seatA = pool[Math.floor(randomFn() * pool.length)];
              if (!seatA) continue;

              let seatB = null;
              if (randomFn() < 0.65) {
                const nbs = neighborMap.get(seatA) || [];
                if (nbs.length) {
                  const candidates = nbs.filter(nb => mutableSeatSet.has(nb));
                  if (candidates.length) {
                    seatB = candidates[Math.floor(randomFn() * candidates.length)];
                  }
                }
              }
              if (!seatB) {
                const poolB = (hotPool.length && randomFn() < 0.35) ? hotPool : mutableSeats;
                seatB = poolB[Math.floor(randomFn() * poolB.length)];
              }
              if (!seatB || seatB === seatA) continue;

              const aVal = current.get(seatA);
              const bVal = current.get(seatB);
              if (!aVal && !bVal) continue;

              current.set(seatA, bVal || null);
              current.set(seatB, aVal || null);
              const newCost = costOf(current);
              const delta = newCost - currentCost;
              const accept = delta <= 0 || randomFn() < Math.exp(-delta / Math.max(temp, 0.001));

              if (accept) {
                currentCost = newCost;
                if (newCost < bestCost) {
                  best = cloneSeatMap(current);
                  bestCost = newCost;
                  lastBestTs = now;
                }
              } else {
                current.set(seatA, aVal || null);
                current.set(seatB, bVal || null);
              }

              const stalledLong = (now - lastBestTs) >= Math.max(350, timeLimitMs * 0.35);
              const lateInRun = elapsed >= (timeLimitMs * 0.65);
              if (stalledLong && lateInRun && maxSeatDegree > 0) {
                current = perturbSeatMap(best, mutableSeats, randomFn, Math.max(6, Math.floor(mutableSeats.length / 2)));
                currentCost = costOf(current);
                lastBestTs = now;
                refreshHotPool();
              }
            }
            const totalElapsed = nowMs() - startTs;
            if (progressCb) progressCb(1, totalElapsed, bestCost, true);
            return { map: best, bestCost, timeLimitHit, elapsedMs: totalElapsed };
          }

          function exactOptimizeSeatMap(initialMap, activeIds, studentById, lockedSeatIds = new Set(), options = {}) {
            const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            const timeLimitMs = Math.max(50, options.timeLimitMs || 4000);
            const progressCb = (typeof options.onProgress === 'function') ? options.onProgress : null;
            const startTs = nowMs();
            const activeSet = new Set(activeIds);
            const mergedPairs = state.mergedPairs || new Set();
            const teacherDistanceMap = getTeacherDistanceMap();
            const teacherDistanceWanted = new Set(Array.from(teacherDistanceMap.keys()));
            const genderAlternate = !!state.conditions?.genderAlternation;
            const conflictCache = createConflictCache(activeSet, studentById, mergedPairs, {
              activeIds,
              genderAlternate,
              teacherDistanceMap,
              teacherDistanceWanted,
            });
            const mutableSeats = activeIds.filter(id => !lockedSeatIds.has(id));
            const studentsToPlace = Array.from(initialMap.entries())
              .filter(([, sid]) => sid && sid !== 'TEACHER')
              .map(([, sid]) => sid)
              .filter(sid => {
                const seatOf = [...initialMap.entries()].find(([seatId, val]) => val === sid);
                if (!seatOf) return true;
                return !lockedSeatIds.has(seatOf[0]);
              });
            const uniqueStudents = Array.from(new Set(studentsToPlace));
            if (!uniqueStudents.length || !mutableSeats.length) {
              const bestCost = countConflicts(initialMap, activeSet, studentById, mergedPairs, conflictCache);
              if (progressCb) progressCb(1, 0, bestCost, true);
              return { map: initialMap, bestCost, timeLimitHit: false, elapsedMs: 0 };
            }
            uniqueStudents.sort((a, b) => {
              const sa = studentById.get(a) || {};
              const sb = studentById.get(b) || {};
              const aFront = teacherDistanceWanted.has(a) ? 1 : 0;
              const bFront = teacherDistanceWanted.has(b) ? 1 : 0;
              if (aFront !== bFront) return bFront - aFront;
              const degA = (sa.foes?.length || 0) * 2 + buddyCount(sa);
              const degB = (sb.foes?.length || 0) * 2 + buddyCount(sb);
              return degB - degA;
            });
            const variableStudentSet = new Set(uniqueStudents);
            const fixedStudentIds = new Set();
            initialMap.forEach((sid) => {
              if (!sid || sid === 'TEACHER') return;
              if (!variableStudentSet.has(sid)) fixedStudentIds.add(sid);
            });

            const seatCoords = conflictCache.seatCoords;
            const neighborMap = new Map();
            activeIds.forEach(seatId => {
              const coords = seatCoords.get(seatId);
              if (!coords) return;
              const { r, c } = coords;
              const cand = [`${r - 1}-${c}`, `${r + 1}-${c}`, `${r}-${c - 1}`, `${r}-${c + 1}`];
              neighborMap.set(seatId, cand.filter(n => activeSet.has(n)));
            });
            const maxSeatDegree = Math.max(0, ...mutableSeats.map(id => (neighborMap.get(id) || []).length));
            const teacherSeatId = [...initialMap.entries()].find(([, val]) => val === 'TEACHER')?.[0] || null;
            const teacherRow = teacherSeatId ? parseInt(teacherSeatId.split('-')[0], 10) : null;
            const activeRows = getActiveRows(activeSet);
            const seatTeacherDist = new Map();
            if (teacherRow !== null) {
              activeIds.forEach(seatId => {
                const coords = seatCoords.get(seatId);
                const row = coords?.r ?? parseInt(String(seatId).split('-')[0], 10);
                if (!Number.isFinite(row)) return;
                seatTeacherDist.set(seatId, activeRowDistance(activeRows, teacherRow, row));
              });
            }

            const maxMergeFactor = 2;
            const buddyBonusOneWay = BUDDY_ADJACENT_BONUS_ONE_WAY;
            const maxEdgeBonus = maxMergeFactor * buddyBonusOneWay * 2;

            const pairBonusUpper = (aId, bId) => {
              const a = studentById.get(aId);
              const b = studentById.get(bId);
              if (!a || !b) return 0;
              if (hasFoePreference(a, bId) || hasFoePreference(b, aId)) return 0;
              const aLikesB = hasBuddyPreference(a, bId);
              const bLikesA = hasBuddyPreference(b, aId);
              if (!aLikesB && !bLikesA) return 0;
              let base = 0;
              if (aLikesB) base += buddyBonusOneWay;
              if (bLikesA) base += buddyBonusOneWay;
              return maxMergeFactor * base;
            };

            const varVarPlacedBonusPrefix = new Array(uniqueStudents.length + 1).fill(0);
            for (let placedCount = 1; placedCount <= uniqueStudents.length; placedCount++) {
              const newStudent = uniqueStudents[placedCount - 1];
              let add = 0;
              for (let j = 0; j < placedCount - 1; j++) {
                add += pairBonusUpper(newStudent, uniqueStudents[j]);
              }
              varVarPlacedBonusPrefix[placedCount] = varVarPlacedBonusPrefix[placedCount - 1] + add;
            }
            const varVarTotalBonusUpper = varVarPlacedBonusPrefix[uniqueStudents.length];

            const varFixedBonusByVar = uniqueStudents.map(varId => {
              let sum = 0;
              fixedStudentIds.forEach(fixedId => { sum += pairBonusUpper(varId, fixedId); });
              return sum;
            });
            const varFixedBonusSuffix = new Array(uniqueStudents.length + 1).fill(0);
            for (let i = uniqueStudents.length - 1; i >= 0; i--) {
              varFixedBonusSuffix[i] = varFixedBonusSuffix[i + 1] + varFixedBonusByVar[i];
            }

            const remainingBuddyBonusUpperBound = (placedCount, availableSeatsSet) => {
              const remainingStudents = uniqueStudents.length - placedCount;
              if (remainingStudents <= 0) return 0;

              const varVarRemainingUpper = varVarTotalBonusUpper - varVarPlacedBonusPrefix[placedCount];
              const varFixedRemainingUpper = varFixedBonusSuffix[placedCount];
              const pairUpper = varVarRemainingUpper + varFixedRemainingUpper;

              if (!availableSeatsSet || typeof availableSeatsSet.forEach !== 'function') return pairUpper;

              let edgePotential = 0;
              availableSeatsSet.forEach(seatId => {
                const neighbors = neighborMap.get(seatId) || [];
                for (const nb of neighbors) {
                  if (availableSeatsSet.has(nb)) {
                    if (String(seatId) < String(nb)) edgePotential += 1;
                  } else {
                    edgePotential += 1;
                  }
                }
              });
              const edgesByStudents = remainingStudents * maxSeatDegree;
              const edgeUpper = Math.min(edgePotential, edgesByStudents);
              const seatUpper = edgeUpper * maxEdgeBonus;

              return Math.min(pairUpper, seatUpper);
            };

            const best = { cost: Infinity, map: initialMap };
            const currentMap = cloneSeatMap(initialMap);
            const assignSeat = (seatId, studentId) => { currentMap.set(seatId, studentId); };
            const freeSeat = (seatId) => { currentMap.set(seatId, null); };
            const availableSeats = new Set(mutableSeats);
            uniqueStudents.forEach(sid => {
              const entry = [...currentMap.entries()].find(([, val]) => val === sid);
              if (entry && !lockedSeatIds.has(entry[0])) {
                freeSeat(entry[0]);
              }
            });

            let nodes = 0;
            const recurse = (idx) => {
              nodes++;
              const now = nowMs();
              const elapsed = now - startTs;
              if (elapsed >= timeLimitMs) return true;
              if (progressCb && nodes % 200 === 0) {
                const pct = Math.min(1, elapsed / timeLimitMs);
                progressCb(pct, elapsed, best.cost);
              }
              if (idx >= uniqueStudents.length) {
                const cost = countConflicts(currentMap, activeSet, studentById, mergedPairs, conflictCache);
                if (cost < best.cost) {
                  best.cost = cost;
                  best.map = cloneSeatMap(currentMap);
                }
                return false;
              }
              const studentId = uniqueStudents[idx];
              const wantsFront = teacherDistanceWanted.has(studentId);
              const seatsSnapshot = Array.from(availableSeats).sort((a, b) => {
                if (wantsFront && teacherRow !== null) {
                  const rawA = seatTeacherDist.get(a);
                  const rawB = seatTeacherDist.get(b);
                  const distA = Number.isFinite(rawA) ? rawA : null;
                  const distB = Number.isFinite(rawB) ? rawB : null;
                  if (distA !== null && distB !== null && distA !== distB) return distA - distB;
                  if (distA === null && distB !== null) return 1;
                  if (distA !== null && distB === null) return -1;
                }
                const degA = (neighborMap.get(a) || []).length;
                const degB = (neighborMap.get(b) || []).length;
                return degA - degB;
              });
              for (const seatId of seatsSnapshot) {
                assignSeat(seatId, studentId);
                availableSeats.delete(seatId);
                const partialCost = countConflicts(currentMap, activeSet, studentById, mergedPairs, conflictCache);
                const placedCount = idx + 1;
                const optimisticLowerBound = partialCost - remainingBuddyBonusUpperBound(placedCount, availableSeats);
                if (optimisticLowerBound < best.cost) {
                  const abort = recurse(idx + 1);
                  if (abort) return true;
                }
                freeSeat(seatId);
                availableSeats.add(seatId);
              }
              return false;
            };
            const timeLimitHit = recurse(0);
            const elapsedMs = nowMs() - startTs;
            if (progressCb) progressCb(1, elapsedMs, best.cost, true);
            return { map: best.map, bestCost: best.cost, timeLimitHit, elapsedMs };
          }

          function improveSeatMapWithBestSwaps(initialMap, activeIds, studentById, lockedSeatIds = new Set(), options = {}) {
            const startTs = nowMs();
            const timeLimitMs = Number.isFinite(options.timeLimitMs) ? Math.max(0, options.timeLimitMs) : null;
            const deadlineTs = timeLimitMs === null ? null : (startTs + timeLimitMs);
            const shouldStop = () => (deadlineTs !== null) && nowMs() >= deadlineTs;

            const activeSet = new Set(activeIds);
            const mergedPairs = state.mergedPairs || new Set();
            const teacherDistanceMap = getTeacherDistanceMap();
            const teacherDistanceWanted = new Set(Array.from(teacherDistanceMap.keys()));
            const genderAlternate = !!state.conditions?.genderAlternation;
            const conflictCache = createConflictCache(activeSet, studentById, mergedPairs, {
              activeIds,
              genderAlternate,
              teacherDistanceMap,
              teacherDistanceWanted,
            });
            const costOf = (map) => countConflicts(map, activeSet, studentById, mergedPairs, conflictCache);
            const seatSorter = (a, b) => {
              const [ar, ac] = String(a).split('-').map(Number);
              const [br, bc] = String(b).split('-').map(Number);
              if (ar === br) return (ac || 0) - (bc || 0);
              return (ar || 0) - (br || 0);
            };
            const mutableSeats = activeIds.filter(id => !lockedSeatIds.has(id)).sort(seatSorter);
            const pairCount = (mutableSeats.length * (mutableSeats.length - 1)) / 2;

            const maxPasses = Number.isInteger(options.maxPasses) ? Math.max(1, options.maxPasses) : 10;
            const fullPairLimit = Number.isInteger(options.fullPairLimit) ? Math.max(0, options.fullPairLimit) : 6000;
            const maxFocusSeats = Number.isInteger(options.maxFocusSeats) ? Math.max(4, options.maxFocusSeats) : 24;
            const EPS = 1e-9;

            if (mutableSeats.length < 2) {
              const bestCost = costOf(initialMap);
              return { map: cloneSeatMap(initialMap), bestCost, passes: 0, evaluations: 0, timeLimitHit: false, elapsedMs: 0 };
            }

            const seatCoords = conflictCache.seatCoords;
            const neighborMap = new Map();
            activeIds.forEach(seatId => {
              const coords = seatCoords.get(seatId);
              if (!coords) return;
              const { r, c } = coords;
              const cand = [`${r - 1}-${c}`, `${r + 1}-${c}`, `${r}-${c - 1}`, `${r}-${c + 1}`];
              neighborMap.set(seatId, cand.filter(n => activeSet.has(n)));
            });

            const teacherSeatId = [...initialMap.entries()].find(([, val]) => val === 'TEACHER')?.[0] || null;
            const teacherCoords = teacherSeatId ? seatCoords.get(teacherSeatId) : null;
            const teacherRowIdx = (teacherCoords && conflictCache.rowIndex.has(teacherCoords.r))
              ? conflictCache.rowIndex.get(teacherCoords.r)
              : null;

            const computeFocusSet = (currentMap) => {
              if (pairCount <= fullPairLimit) return null;
              const seatByStudent = new Map();
              currentMap.forEach((sid, seatId) => {
                if (sid && sid !== 'TEACHER') seatByStudent.set(sid, seatId);
              });
              const weight = new Map();
              mutableSeats.forEach(seatId => weight.set(seatId, 0));
              const bump = (seatId, w) => {
                if (!seatId || !weight.has(seatId)) return;
                weight.set(seatId, (weight.get(seatId) || 0) + w);
              };

              mutableSeats.forEach(seatId => {
                const sid = currentMap.get(seatId);
                if (!sid || sid === 'TEACHER') return;
                const student = studentById.get(sid);
                if (!student) return;

                const deg = ((student.foes?.length || 0) * 2) + buddyCount(student);
                if (deg) bump(seatId, deg * 0.05);

                if (teacherSeatId && teacherRowIdx !== null && teacherDistanceWanted.has(sid)) {
                  const seatRowIdx = conflictCache.seatRowIndex.get(seatId);
                  if (seatRowIdx !== undefined) {
                    const dist = Math.abs(seatRowIdx - teacherRowIdx);
                    if (dist >= 3) bump(seatId, 5);
                    else if (dist === 2) bump(seatId, 2);
                  }
                }

                const neighbors = neighborMap.get(seatId) || [];
                for (const nb of neighbors) {
                  const occ = currentMap.get(nb);
                  if (!occ || occ === 'TEACHER') continue;
                  const other = studentById.get(occ);
                  if (!other) continue;
                  const mergedKey = pairKey(seatId, nb);
                  const mergeFactor = mergedKey && mergedPairs instanceof Set && mergedPairs.has(mergedKey) ? 2 : 1;
                  if (hasFoePreference(student, occ)) {
                    bump(seatId, 6 * mergeFactor);
                  } else if (genderAlternate) {
                    const gA = genderCode(student);
                    const gB = genderCode(other);
                    if (gA && gB && gA === gB) {
                      bump(seatId, 1);
                    }
                  }
                  if (buddyCount(student)) {
                    const aLikesB = hasBuddyPreference(student, occ);
                    if (aLikesB && !hasFoePreference(student, occ)) {
                      bump(seatId, BUDDY_ADJACENT_BONUS_ONE_WAY);
                    }
                  }
                  if (buddyCount(other)) {
                    const bLikesA = hasBuddyPreference(other, sid);
                    if (bLikesA && !hasFoePreference(other, sid)) {
                      bump(nb, BUDDY_ADJACENT_BONUS_ONE_WAY);
                    }
                  }
                }

                const foes = Array.isArray(student.foes) ? student.foes : [];
                for (const foeId of foes) {
                  const otherSeat = seatByStudent.get(foeId);
                  if (!otherSeat) continue;
                  const a = seatCoords.get(seatId);
                  const b = seatCoords.get(otherSeat);
                  if (!a || !b) continue;
                  const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                  if (dist > 0 && dist < 3) bump(seatId, 1);
                  else if (dist < 5) bump(seatId, 0.35);
                }
              });

              const focusCount = Math.min(
                maxFocusSeats,
                Math.max(12, Math.ceil(Math.sqrt(mutableSeats.length) * 3))
              );
              const ranked = Array.from(weight.entries()).sort((a, b) => {
                const dw = (b[1] || 0) - (a[1] || 0);
                if (Math.abs(dw) > EPS) return dw;
                return seatSorter(a[0], b[0]);
              });
              const picked = ranked.slice(0, focusCount).map(([seatId]) => seatId);
              return new Set(picked);
            };

            let current = cloneSeatMap(initialMap);
            let currentCost = costOf(current);
            let evaluations = 0;
            let passes = 0;
            let timeLimitHit = false;

            while (passes < maxPasses) {
              if (shouldStop()) { timeLimitHit = true; break; }
              const focusSet = computeFocusSet(current);
              let bestDelta = 0;
              let bestI = -1;
              let bestJ = -1;
              let bestNewCost = currentCost;
              let stop = false;

              for (let i = 0; i < mutableSeats.length; i++) {
                const seatA = mutableSeats[i];
                const aVal = current.get(seatA) || null;
                for (let j = i + 1; j < mutableSeats.length; j++) {
                  const seatB = mutableSeats[j];
                  if (focusSet && !(focusSet.has(seatA) || focusSet.has(seatB))) continue;

                  const bVal = current.get(seatB) || null;
                  if (!aVal && !bVal) continue;
                  if (aVal === 'TEACHER' || bVal === 'TEACHER') continue;

                  if (evaluations % 120 === 0 && shouldStop()) { timeLimitHit = true; stop = true; break; }
                  current.set(seatA, bVal);
                  current.set(seatB, aVal);
                  const newCost = costOf(current);
                  current.set(seatA, aVal);
                  current.set(seatB, bVal);
                  evaluations++;

                  const delta = newCost - currentCost;
                  if (delta < bestDelta - EPS) {
                    bestDelta = delta;
                    bestI = i;
                    bestJ = j;
                    bestNewCost = newCost;
                  } else if (bestI !== -1 && Math.abs(delta - bestDelta) <= EPS) {
                    if (i < bestI || (i === bestI && j < bestJ)) {
                      bestI = i;
                      bestJ = j;
                      bestNewCost = newCost;
                    }
                  }
                }
                if (stop) break;
              }

              if (bestI === -1 || bestDelta > -EPS) break;
              const seatA = mutableSeats[bestI];
              const seatB = mutableSeats[bestJ];
              const aVal = current.get(seatA) || null;
              const bVal = current.get(seatB) || null;
              current.set(seatA, bVal);
              current.set(seatB, aVal);
              currentCost = bestNewCost;
              passes++;
            }

            const elapsedMs = nowMs() - startTs;
            return { map: current, bestCost: currentCost, passes, evaluations, timeLimitHit, elapsedMs };
          }

          function improveSeatMapWithWorstStudents(initialMap, activeIds, studentById, lockedSeatIds = new Set(), options = {}) {
            const now = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
            const startTs = now();
            const timeLimitMs = Number.isFinite(options.timeLimitMs) ? Math.max(0, options.timeLimitMs) : null;
            const deadlineTs = timeLimitMs === null ? null : (startTs + timeLimitMs);
            const shouldStop = () => (deadlineTs !== null) && now() >= deadlineTs;

            const activeSet = new Set(activeIds);
            const mergedPairs = state.mergedPairs || new Set();
            const teacherDistanceMap = getTeacherDistanceMap();
            const teacherDistanceWanted = new Set(Array.from(teacherDistanceMap.keys()));
            const genderAlternate = !!state.conditions?.genderAlternation;
            const conflictCache = createConflictCache(activeSet, studentById, mergedPairs, {
              activeIds,
              genderAlternate,
              teacherDistanceMap,
              teacherDistanceWanted,
            });

            const costOf = (map) => countConflicts(map, activeSet, studentById, mergedPairs, conflictCache);
            const current = cloneSeatMap(initialMap);
            let currentCost = costOf(current);

            const mutableSeats = activeIds.filter(id => !lockedSeatIds.has(id));
            if (mutableSeats.length < 2) {
              return { map: current, bestCost: currentCost, swaps: 0, rounds: 0, timeLimitHit: false, elapsedMs: 0 };
            }

            const maxRounds = Number.isInteger(options.maxRounds) ? Math.max(1, options.maxRounds) : 4;
            const maxStudents = Number.isInteger(options.maxStudents) ? Math.max(1, options.maxStudents) : Math.min(5, Math.ceil(mutableSeats.length / 3));
            const EPS = 1e-9;

            let swaps = 0;
            let rounds = 0;
            let timeLimitHit = false;

            while (rounds < maxRounds) {
              if (shouldStop()) { timeLimitHit = true; break; }

              const scoreMap = computeIndividualScoresForMap(current, activeIds, studentById, mergedPairs, conflictCache);
              const worst = Array.from(scoreMap.entries())
                .sort((a, b) => (b[1] || 0) - (a[1] || 0))
                .slice(0, maxStudents)
                .map(([sid]) => sid);

              if (!worst.length) break;

              let bestDelta = 0;
              let bestSwap = null;

              for (let wi = 0; wi < worst.length; wi++) {
                if (shouldStop()) { timeLimitHit = true; break; }
                const sid = worst[wi];
                const seatA = [...current.entries()].find(([, val]) => val === sid)?.[0];
                if (!seatA) continue;

                for (let j = 0; j < mutableSeats.length; j++) {
                  if (shouldStop()) { timeLimitHit = true; break; }
                  const seatB = mutableSeats[j];
                  if (seatB === seatA) continue;
                  const aVal = current.get(seatA) || null;
                  const bVal = current.get(seatB) || null;
                  if (bVal === 'TEACHER') continue;

                  current.set(seatA, bVal);
                  current.set(seatB, aVal);
                  const newCost = costOf(current);
                  current.set(seatA, aVal);
                  current.set(seatB, bVal);

                  const delta = newCost - currentCost;
                  if (delta < bestDelta - EPS) {
                    bestDelta = delta;
                    bestSwap = { seatA, seatB, newCost };
                  }
                }
                if (timeLimitHit) break;
              }

              if (!bestSwap) break;
              const aVal = current.get(bestSwap.seatA) || null;
              const bVal = current.get(bestSwap.seatB) || null;
              current.set(bestSwap.seatA, bVal);
              current.set(bestSwap.seatB, aVal);
              currentCost = bestSwap.newCost;
              swaps++;
              rounds++;
            }

            const elapsedMs = now() - startTs;
            return { map: current, bestCost: currentCost, swaps, rounds, timeLimitHit, elapsedMs };
          }

          els.templateLink?.addEventListener('click', (e) => {
            e.preventDefault();
            downloadCsvTemplate();
          });

          els.file.addEventListener('change', async (e) => {
            const f = e.target.files && e.target.files[0];
            if (!f) {
              state.csvName = '';
              updateCsvStatusDisplay();
              return;
            }
            try {
              await importCsvFromFile(f);
            } catch (err) {
              console.error(err);
              showMessage(err?.message || 'Namensliste konnte nicht geladen werden.', 'error');
            }
          });

          const isEventInsideCsvDropZone = (event) => {
            const target = event?.target;
            if (!(target instanceof Element)) return false;
            return Boolean(target.closest('#csv-drop-zone'));
          };

          if (els.csvDropZone) {
            let csvDragDepth = 0;
            const clearCsvDragState = () => {
              csvDragDepth = 0;
              els.csvDropZone.classList.remove('drag-over-file');
            };
            els.csvDropZone.addEventListener('dragenter', (e) => {
              if (!dataTransferHasFiles(e.dataTransfer)) return;
              e.preventDefault();
              csvDragDepth += 1;
              els.csvDropZone.classList.add('drag-over-file');
            });
            els.csvDropZone.addEventListener('dragover', (e) => {
              if (!dataTransferHasFiles(e.dataTransfer)) return;
              e.preventDefault();
              if (e.dataTransfer) {
                e.dataTransfer.dropEffect = 'copy';
              }
              els.csvDropZone.classList.add('drag-over-file');
            });
            els.csvDropZone.addEventListener('dragleave', (e) => {
              e.preventDefault();
              csvDragDepth = Math.max(0, csvDragDepth - 1);
              if (csvDragDepth === 0) {
                els.csvDropZone.classList.remove('drag-over-file');
              }
            });
            els.csvDropZone.addEventListener('drop', async (e) => {
              if (!dataTransferHasFiles(e.dataTransfer)) return;
              e.preventDefault();
              e.stopPropagation();
              clearCsvDragState();
              const droppedFiles = Array.from(e.dataTransfer?.files || []);
              const csvFile = droppedFiles.find(isCsvFile);
              if (!csvFile) {
                showMessage('Bitte hier eine CSV-Datei ablegen.', 'warn', { presentation: 'toast' });
                return;
              }
              try {
                await importCsvFromFile(csvFile);
              } catch (err) {
                console.error(err);
                showMessage(err?.message || 'Namensliste konnte nicht geladen werden.', 'error');
              }
            });
            document.addEventListener('drop', clearCsvDragState);
            document.addEventListener('dragend', clearCsvDragState);
          }

          document.addEventListener('dragover', (e) => {
            if (!dataTransferHasFiles(e.dataTransfer)) return;
            if (isEventInsideCsvDropZone(e)) return;
            e.preventDefault();
            if (e.dataTransfer) {
              e.dataTransfer.dropEffect = 'copy';
            }
          });

          document.addEventListener('drop', async (e) => {
            if (!dataTransferHasFiles(e.dataTransfer)) return;
            if (isEventInsideCsvDropZone(e)) return;
            e.preventDefault();
            const droppedFiles = Array.from(e.dataTransfer?.files || []);
            const jsonFile = droppedFiles.find(isJsonFile);
            if (!jsonFile) {
              const csvFile = droppedFiles.find(isCsvFile);
              if (csvFile) {
                showMessage('CSV bitte im Feld „Namensliste auswählen“ ablegen.', 'warn', { presentation: 'toast' });
              } else {
                showMessage('Hier kann nur ein Sitzplan als JSON geladen werden.', 'warn', { presentation: 'toast' });
              }
              return;
            }
            try {
              await importPlanFromFile(jsonFile);
            } catch (err) {
              console.error(err);
              showMessage(err?.message || 'Sitzplan konnte nicht geladen werden.', 'error');
            }
          });


          els.exportPlan.addEventListener('click', () => handleSeatplanSaveClick());
          els.courseSeatplanRoom.maxLength = COURSE_SEATPLAN_ROOM_MAX_LENGTH;
          els.courseSeatplanSettingsCancel.addEventListener('click', () => els.courseSeatplanSettingsDialog.close());
          els.courseSeatplanSettingsForm.addEventListener('submit', event => {
            event.preventDefault();
            const dialog = els.courseSeatplanSettingsDialog;
            const room = els.courseSeatplanRoom.value;
            const slotIds = new FormData(els.courseSeatplanSettingsForm).getAll('slotId').map(Number);
            if (requestCourseSeatplanSave('settings', dialog.dataset.planId, { room, slotIds })) dialog.close();
          });
          els.courseGradeCompleteSave?.addEventListener('click', () => {
            void requestCourseGradeSave();
          });
          els.courseGradeOverlaySave?.addEventListener('click', () => {
            void requestCourseGradeSave();
          });
          els.courseGradeEntryModeButton?.addEventListener('click', () => {
            void chooseCourseGradeEntryMode();
          });
          els.courseGradeCompleteCancel?.addEventListener('click', () => {
            if (state.pendingCourseGradeSaveRequestId) return;
            closeCourseGradeCompleteDialog();
          });
          els.courseGradeCompleteDialog?.addEventListener('cancel', event => {
            event.preventDefault();
            if (state.pendingCourseGradeSaveRequestId) return;
            closeCourseGradeCompleteDialog();
          });
          document.addEventListener('pointerdown', e => {
            const target = e.target;
            if (
              target instanceof Element
              && (
                target.closest('#course-grade-picker')
                || target.closest("input[data-course-grade-input='1']")
                || target.closest('.course-grade-hit-area')
              )
            ) {
              return;
            }
            hideCourseGradePicker(e);
          });
          els.importPlan.addEventListener('click', () => {
            els.importPlanFile?.click();
          });
          els.printPlan.addEventListener('click', openSeatPlanPrintPreview);
          els.printPreviewConfirm.addEventListener('click', printSeatPlan);
          els.printPreviewDialog.addEventListener('close', () => {
            if (els.printPreviewDialog.open) return;
            els.printPreviewGrid.replaceChildren();
            els.printPreviewTitle.textContent = '';
            els.printPlan.focus({ preventScroll: true });
          });
          window.addEventListener('beforeprint', () => {
            if (els.printOutput.hidden) prepareSeatPlanPrint();
          });
          window.addEventListener('afterprint', clearSeatPlanPrint);
          els.importPlanFile.addEventListener('change', async (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            try {
              await importPlanFromFile(file);
            } catch (err) {
              console.error(err);
              showMessage(err?.message || 'Sitzplan konnte nicht geladen werden.', 'error');
            } finally {
              e.target.value = '';
            }
          });

          els.patternPi?.addEventListener('click', activatePiPattern);
          els.patternE?.addEventListener('click', activateEPattern);
          els.patternBars3?.addEventListener('click', activateBars3Pattern);
          els.patternBars4?.addEventListener('click', activateBars4Pattern);
          els.patternBars3Gang?.addEventListener('click', activateBars3GangPattern);
          els.patternBars4Gang?.addEventListener('click', activateBars4GangPattern);

          function markPlanSavedAction() {
            state.lastActionWasPlanSave = true;
          }

          function markUnsavedAction() {
            state.lastActionWasPlanSave = false;
          }

          document.addEventListener('input', markUnsavedAction, true);
          document.addEventListener('change', markUnsavedAction, true);
          document.addEventListener('click', (e) => {
            const target = e.target;
            if (target instanceof Element && target.closest('#export-plan')) {
              return;
            }
            markUnsavedAction();
          }, true);

          let lastPreferencesFocus = null;
          let preferencesFocusRestorePending = false;

          function isPreferencesDialogOpen() {
            return Boolean(els.preferencesDialog && (els.preferencesDialog.open || els.preferencesDialog.hasAttribute('open')));
          }

          function resetPreferencesFocusTracking() {
            lastPreferencesFocus = null;
            preferencesFocusRestorePending = false;
          }

          function isInteractiveTarget(node) {
            if (!node || !(node instanceof Element)) return false;
            if (node.closest('button, input, select, textarea, option, a, label')) return true;
            const tabTarget = node.closest('[tabindex]');
            if (tabTarget) {
              const attr = tabTarget.getAttribute('tabindex');
              const tabIndex = attr === null ? tabTarget.tabIndex : Number(attr);
              if (Number.isFinite(tabIndex) && tabIndex >= 0) return true;
            }
            if (node.closest('[contenteditable=""], [contenteditable="true"]')) return true;
            return false;
          }

          function rememberPreferencesFocus(target) {
            if (!isPreferencesDialogOpen() || !els.preferencesDialog) return;
            if (!(target instanceof Element)) return;
            if (!els.preferencesDialog.contains(target)) return;
            lastPreferencesFocus = target;
            preferencesFocusRestorePending = false;
          }

          function markPreferencesFocusRestorePending() {
            if (!isPreferencesDialogOpen()) return;
            if (lastPreferencesFocus && lastPreferencesFocus.isConnected) {
              preferencesFocusRestorePending = true;
            }
          }

          function restorePreferencesFocusIfPending() {
            if (!preferencesFocusRestorePending) return;
            preferencesFocusRestorePending = false;
            if (!isPreferencesDialogOpen()) return;
            const target = lastPreferencesFocus;
            if (!target || !target.isConnected || !els.preferencesDialog?.contains(target)) return;
            if ('disabled' in target && target.disabled) return;
            const tryFocus = () => {
              if (!isPreferencesDialogOpen()) return;
              try { target.focus({ preventScroll: true }); }
              catch (_) {
                try { target.focus(); } catch (err) { }
              }
            };
            tryFocus();
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(tryFocus);
              requestAnimationFrame(() => requestAnimationFrame(tryFocus));
            }
            setTimeout(tryFocus, 25);
            setTimeout(tryFocus, 75);
            setTimeout(tryFocus, 150);
          }

          function handlePreferencesPointerDown(e) {
            if (!isPreferencesDialogOpen()) return;
            const target = e.target;
            if (isInteractiveTarget(target)) {
              preferencesFocusRestorePending = false;
              return;
            }
            markPreferencesFocusRestorePending();
            restorePreferencesFocusIfPending();
          }

          if (els.preferencesDialog) {
            els.preferencesDialog.addEventListener('focusin', e => rememberPreferencesFocus(e.target));
            window.addEventListener('blur', () => markPreferencesFocusRestorePending());
            window.addEventListener('focus', () => restorePreferencesFocusIfPending());
            window.addEventListener('pointerdown', handlePreferencesPointerDown, true);
            window.addEventListener('pointerup', () => restorePreferencesFocusIfPending(), true);
            document.addEventListener('visibilitychange', () => {
              if (document.visibilityState === 'hidden') {
                markPreferencesFocusRestorePending();
              } else if (document.visibilityState === 'visible') {
                restorePreferencesFocusIfPending();
              }
            });
          }
          els.seatPreferences?.addEventListener('click', () => {
            if (!state.students.length) {
              showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' });
              return;
            }
            buildSeatPreferencesTable();
            if (els.preferencesGuessHint) {
              els.preferencesGuessHint.textContent = '';
              els.preferencesGuessHint.title = '';
              els.preferencesGuessHint.style.fontSize = '';
            }
            if (els.preferencesDialog) {
              if (typeof els.preferencesDialog.showModal === 'function') {
                els.preferencesDialog.showModal();
              } else {
                els.preferencesDialog.setAttribute('open', 'open');
              }
              const focusDialog = () => { els.preferencesDialog?.focus({ preventScroll: true }); };
              if (typeof queueMicrotask === 'function') { queueMicrotask(focusDialog); }
              else { setTimeout(focusDialog, 0); }
            }
          });
          els.preferencesForm?.addEventListener('submit', e => {
            e.preventDefault();
            const conflicts = savePreferencesFromForm();
            markUnsavedAction();
            if (els.preferencesDialog) {
              if (typeof els.preferencesDialog.close === 'function' && els.preferencesDialog.open) {
                els.preferencesDialog.close();
              }
              els.preferencesDialog.removeAttribute('open');
              resetPreferencesFocusTracking();
            }
            if (Array.isArray(conflicts) && conflicts.length) {
              openPreferenceConflictsDialog(conflicts);
            }
          });
          els.preferencesCancel?.addEventListener('click', () => {
            if (els.preferencesDialog) {
              if (typeof els.preferencesDialog.close === 'function' && els.preferencesDialog.open) {
                els.preferencesDialog.close();
              }
              els.preferencesDialog.removeAttribute('open');
              resetPreferencesFocusTracking();
            }
          });
          els.preferencesGuessGender?.addEventListener('click', () => {
            applyGenderGuessInPreferences();
          });
          els.preferencesResetAll?.addEventListener('click', () => {
            resetAllPreferencesInDialog();
          });
          els.preferencesResetGender?.addEventListener('click', () => {
            resetGenderAssignmentsInPreferences();
          });
          els.preferencesGenderMixing?.addEventListener('input', () => {
            const settings = genderSettingsFromMixingSlider(els.preferencesGenderMixing.value);
            syncGenderMixingSlider(settings.genderMode, settings.genderMixWeight);
          });
          els.preferencesDialog?.addEventListener('cancel', e => {
            e.preventDefault();
            if (typeof els.preferencesDialog?.close === 'function' && els.preferencesDialog.open) {
              els.preferencesDialog.close();
            }
            els.preferencesDialog?.removeAttribute('open');
            resetPreferencesFocusTracking();
          });
          els.preferenceConflictsDialogClose?.addEventListener('click', () => {
            closePreferenceConflictsDialog();
          });
          els.preferenceConflictsDialog?.addEventListener('cancel', e => {
            e.preventDefault();
            closePreferenceConflictsDialog();
          });
          els.criteriaDialogClose?.addEventListener('click', () => {
            closeCriteriaDialog();
          });
          els.criteriaDialog?.addEventListener('cancel', e => {
            e.preventDefault();
            closeCriteriaDialog();
          });

          els.toggleSeatScores?.addEventListener('click', () => {
            state.seatScoresHidden = !state.seatScoresHidden;
            applySeatScoreVisibility();
            syncSeatScoreToggleButton();
          });
          els.summaryDialogClose?.addEventListener('click', () => {
            closeSummaryDialog();
          });
          els.summaryDialog?.addEventListener('cancel', e => {
            e.preventDefault();
            closeSummaryDialog();
          });
          els.preferencesTableBody?.addEventListener('change', e => {
            const target = e.target;
            if (!target || (target.tagName !== 'SELECT' && target.type !== 'checkbox')) return;

            const sid = target.dataset.studentId;
            if (!sid) return;

            if (target.dataset.preference === 'alone') {
              syncBuddyPreferenceAvailability(sid);
              return;
            }

            if (target.dataset.genderChoice) {
              if (target.checked) {
                const siblings = els.preferencesTableBody.querySelectorAll(`input[data-student-id="${sid}"][data-gender-choice]`);
                siblings.forEach(cb => {
                  if (cb !== target) cb.checked = false;
                });
              }
              return;
            }

            if (!target.dataset.prefType) return;

            updatePreferenceOptionDisablingForStudent(sid);
          });

          const twoerToggleInputs = Array.from(document.querySelectorAll('input[name="twoer-toggle"]'));
          if (twoerToggleInputs.length) {
            const applyInitialMergeMode = () => {
              const checked = twoerToggleInputs.find(input => input.checked);
              setMergeModeFromToggle(checked?.value || 'zulässig');
            };
            twoerToggleInputs.forEach(input => {
              input.addEventListener('change', () => {
                if (input.checked) {
                  setMergeModeFromToggle(input.value);
                }
              });
            });
            applyInitialMergeMode();
          } else {
            applyMergeIconVisibility();
          }


          els.random.addEventListener('click', () => {
            if (!state.students.length) { showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' }); return; }
            const activeIds = Array.from(state.activeSeats);
            if (!activeIds.length) { showMessage('Bitte zuerst Platzraster einrichten.', 'warn', { presentation: 'toast' }); return; }
            const teacherSeat = Object.entries(state.seats).find(([, sid]) => sid === 'TEACHER');
            const teacherSeatId = teacherSeat ? teacherSeat[0] : null;
            const targetSeats = activeIds.filter(id => id !== teacherSeatId);
            if (!targetSeats.length) { showMessage('Keine freien aktiven Plätze verfügbar.', 'warn', { presentation: 'toast' }); return; }
            const shuffled = state.students.slice();
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            const newSeats = {};
            activeIds.forEach(id => { newSeats[id] = null; });
            if (teacherSeatId) { newSeats[teacherSeatId] = 'TEACHER'; }
            const blockedIds = new Set(Object.values(newSeats).filter(Boolean));
            const pool = shuffled.filter(s => !blockedIds.has(s.id));
            targetSeats.forEach((id, idx) => { const student = pool[idx]; newSeats[id] = student ? student.id : null; });
            state.seats = newSeats;
            renderSeats();
            refreshUnseated();
          });

          els.suggest.addEventListener('click', () => {
            if (!state.students.length) { showMessage('Importiere zuerst die Namensliste!', 'warn', { presentation: 'toast' }); return; }
            const seatSorter = (a, b) => { const [ar, ac] = a.split('-').map(Number); const [br, bc] = b.split('-').map(Number); return ar === br ? ac - bc : ar - br; };
            const activeIds = Array.from(state.activeSeats).sort(seatSorter);
            if (!activeIds.length) { showMessage('Bitte zuerst Plätze aktivieren.', 'warn', { presentation: 'toast' }); return; }
            const hadAssignments = Object.values(state.seats).some(sid => sid && sid !== 'TEACHER');
            if (hadAssignments) {
              showMessage('Beachte, dass das Vorschlagstool nur die Lernenden betrachtet, die noch keinem Sitzplatz im Raster zugewiesen wurden (nutze ggf. "Belegung zurücksetzen").', 'info');
            }
            const teacherSeatId = Object.entries(state.seats).find(([, sid]) => sid === 'TEACHER')?.[0] || null;
            const teacherDistanceConds = Array.from(getTeacherDistanceMap().entries())
              .map(([studentId, maxDistance]) => ({ studentId, maxDistance }));
            if (teacherDistanceConds.length && !teacherSeatId) {
              showMessage('Wenn „weit vorne“ aktiviert ist, muss der Lehrkraft (= vorne) ein Platz zugewiesen sein.', 'warn');
              return;
            }
            const studentCount = state.students.length;
            const smallClass = studentCount <= 22;
            const activeSet = new Set(activeIds);
            const totalBudgetMs = smallClass ? 6500 : 4000;
            const runStarted = nowMs();
            startTimedSuggestProgress(totalBudgetMs, 'Vorschlag wird berechnet...', runStarted);
            const runSuggestion = () => {
              const deadlineTs = runStarted + totalBudgetMs;
              const timeLeftMs = () => Math.max(0, deadlineTs - nowMs());
              const outOfTime = () => timeLeftMs() <= 0;

              try {
                const fixedSeats = new Set(
                  Object.entries(state.seats)
                    .filter(([id, sid]) => sid && sid !== 'TEACHER')
                    .map(([id]) => id)
                );
                const fixedStudentIds = new Set([...fixedSeats].map(id => state.seats[id]).filter(Boolean));

                let targetSeatsArr = activeIds.filter(id => id !== teacherSeatId && !fixedSeats.has(id));
                let availableSet = new Set(targetSeatsArr);
                if (!availableSet.size) {
                  if (fixedSeats.size) {
                    const freed = activeIds.filter(id => id !== teacherSeatId);
                    availableSet = new Set(freed);
                    fixedSeats.clear();
                  } else { showMessage('Keine freien aktiven Plätze verfügbar.', 'warn', { presentation: 'toast' }); return; }
                }

                const studentById = new Map(state.students.map(s => [s.id, s]));
                const mergedPairs = state.mergedPairs || new Set();
                const teacherDistanceMap = getTeacherDistanceMap();
                const teacherDistanceWanted = new Set(Array.from(teacherDistanceMap.keys()));
                const genderAlternate = !!state.conditions?.genderAlternation;
                const conflictCache = createConflictCache(activeSet, studentById, mergedPairs, {
                  activeIds,
                  genderAlternate,
                  teacherDistanceMap,
                  teacherDistanceWanted,
                });

                const seatCoords = conflictCache.seatCoords;
                const neighborMap = new Map();
                activeIds.forEach(seatKey => {
                  const coords = seatCoords.get(seatKey);
                  if (!coords) return;
                  const { r, c } = coords;
                  const cand = [seatId(r - 1, c), seatId(r + 1, c), seatId(r, c - 1), seatId(r, c + 1)];
                  neighborMap.set(seatKey, cand.filter(n => activeSet.has(n)));
                });

                const seatNeighbors = (sid) => neighborMap.get(sid) || [];
                const neighborsOf = (sid) => seatNeighbors(sid).filter(n => availableSet.has(n));

                const occupied = new Map();
                for (const id of fixedSeats) { occupied.set(id, state.seats[id]); }
                if (teacherSeatId) { occupied.set(teacherSeatId, 'TEACHER'); }

                const seatByStudent = new Map();
                for (const id of fixedSeats) {
                  const sid = state.seats[id];
                  if (sid) seatByStudent.set(sid, id);
                }
                const teacherRow = teacherSeatId ? parseInt(teacherSeatId.split('-')[0], 10) : null;
                const activeRows = getActiveRows(activeSet);
                const teacherCoords = teacherSeatId ? seatCoords.get(teacherSeatId) : null;
                const teacherRowIdx = (teacherCoords && conflictCache.rowIndex.has(teacherCoords.r))
                  ? conflictCache.rowIndex.get(teacherCoords.r)
                  : null;

                const teacherPenalty = (studentId, seatKey) => {
                  if (teacherRowIdx === null) return 0;
                  if (!teacherDistanceWanted.has(studentId)) return 0;
                  const seatRowIdx = conflictCache.seatRowIndex.get(seatKey);
                  if (seatRowIdx === undefined) return 0;
                  const dist = Math.abs(seatRowIdx - teacherRowIdx);
                  if (dist >= 3) return 3;
                  if (dist === 2) return 1;
                  return 0;
                };

                const adjacencyCost = (aId, bId, seatA, seatB) => {
                  if (!aId || !bId || aId === 'TEACHER' || bId === 'TEACHER') return 0;
                  if (!studentById.has(aId) || !studentById.has(bId)) return 0;
                  const mergedKey = pairKey(seatA, seatB);
                  const mergeFactor = mergedKey && mergedPairs instanceof Set && mergedPairs.has(mergedKey) ? 2 : 1;
                  let cost = 0;
                  const alonePenalty = ALONE_NEIGHBOR_PENALTY * mergeFactor;
                  if (studentById.get(aId)?.prefersAlone) cost += alonePenalty;
                  if (studentById.get(bId)?.prefersAlone) cost += alonePenalty;
                  if (genderAlternate) {
                    const gA = conflictCache.genderById.get(aId);
                    const gB = conflictCache.genderById.get(bId);
                    if (gA && gB && gA === gB) cost += 0.5;
                  }
                  const foesA = conflictCache.foeSetById.get(aId);
                  const foesB = conflictCache.foeSetById.get(bId);
                  const aFoeB = (foesA instanceof Set && foesA.has(bId));
                  const bFoeA = (foesB instanceof Set && foesB.has(aId));
                  if (aFoeB) cost += 4 * mergeFactor;
                  if (bFoeA) cost += 4 * mergeFactor;
                  if (aFoeB || bFoeA) return cost;
                  const aLikes = conflictCache.buddySetById.get(aId)?.has(bId) || false;
                  const bLikes = conflictCache.buddySetById.get(bId)?.has(aId) || false;
                  if (aLikes) cost -= mergeFactor * BUDDY_ADJACENT_BONUS_ONE_WAY;
                  if (bLikes) cost -= mergeFactor * BUDDY_ADJACENT_BONUS_ONE_WAY;
                  return cost;
                };

                const buddyDistanceBonus = (studentId, seatKey, ignoreStudentId = null) => {
                  const buddies = conflictCache.buddySetById.get(studentId);
                  const hasBuddies = buddies instanceof Set && buddies.size;
                  if (!hasBuddies) return 0;
                  const a = seatCoords.get(seatKey);
                  if (!a) return 0;
                  const foesA = conflictCache.foeSetById.get(studentId);
                  let bonus = 0;
                  buddies.forEach(buddyId => {
                    if (!buddyId || buddyId === ignoreStudentId) return;
                    const buddySeat = seatByStudent.get(buddyId);
                    if (!buddySeat) return;
                    const b = seatCoords.get(buddySeat);
                    if (!b) return;
                    const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                    if (dist < 2 || dist > 3) return;
                    const foesB = conflictCache.foeSetById.get(buddyId);
                    const blocked = (foesA instanceof Set && foesA.has(buddyId))
                      || (foesB instanceof Set && foesB.has(studentId));
                    if (blocked) return;
                    const factor = foeDistanceEffectFactor(a, b, conflictCache.activeHas);
                    bonus += scaledBuddyDistance23(BUDDY_DISTANCE_BASE_BONUS_ONE_WAY, dist) * factor;
                  });
                  return bonus;
                };

                const foeDistanceCost = (studentId, seatKey, ignoreStudentId = null) => {
                  const outgoing = conflictCache.foeSetById.get(studentId);
                  const incoming = conflictCache.incomingFoesById?.get(studentId);
                  const hasOutgoing = outgoing instanceof Set && outgoing.size;
                  const hasIncoming = incoming instanceof Set && incoming.size;
                  if (!hasOutgoing && !hasIncoming) return 0;
                  const a = seatCoords.get(seatKey);
                  if (!a) return 0;
                  let cost = 0;
                  const addPenaltyFor = (foeId) => {
                    if (!foeId || foeId === ignoreStudentId) return;
                    const foeSeat = seatByStudent.get(foeId);
                    if (!foeSeat) return;
                    const b = seatCoords.get(foeSeat);
                    if (!b) return;
                    const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
                    const factor = foeDistanceEffectFactor(a, b, conflictCache.activeHas);
                    if (dist === 2) cost += 1 * factor;
                    else cost += scaledDistance34(0.2, dist) * factor;
                  };
                  if (hasOutgoing) {
                    outgoing.forEach(addPenaltyFor);
                  }
                  if (hasIncoming) {
                    incoming.forEach(addPenaltyFor);
                  }
                  return cost;
                };

                const placementScore = (studentId, seatKey) => {
                  let cost = teacherPenalty(studentId, seatKey);
                  const neighbors = seatNeighbors(seatKey);
                  for (const nb of neighbors) {
                    const occ = occupied.get(nb);
                    if (!occ || occ === 'TEACHER') continue;
                    cost += adjacencyCost(studentId, occ, seatKey, nb);
                  }
                  cost -= buddyDistanceBonus(studentId, seatKey);
                  cost += foeDistanceCost(studentId, seatKey);
                  return cost;
                };

                const violatesFoe = (studentId, seatId, extraOccupants = {}, occMap = null) => {
                  const neighbors = seatNeighbors(seatId);
                  const student = studentById.get(studentId);
                  if (!student) return false;
                  const sourceMap = occMap ?? occupied;
                  for (const nb of neighbors) {
                    const occ = Object.prototype.hasOwnProperty.call(extraOccupants, nb)
                      ? extraOccupants[nb]
                      : sourceMap instanceof Map
                        ? sourceMap.get(nb)
                        : sourceMap && typeof sourceMap === 'object'
                          ? sourceMap[nb]
                          : undefined;
                    if (!occ || occ === 'TEACHER') continue;
                    if (hasFoePreference(student, occ)) return true;
                  }
                  return false;
                };
                const violatesPlacement = (studentId, seatId, extraOccupants = {}, occMap = null) => {
                  return violatesFoe(studentId, seatId, extraOccupants, occMap);
                };

                const wants = new Map(state.students.map(s => [s.id, new Set(getBuddyList(s))]));
                const seenPairs = new Set(); const mutualPairs = []; const oneWayPairs = [];
                state.students.forEach(s => {
                  getBuddyList(s).forEach(bid => {
                    if (!studentById.has(bid) || bid === s.id) return;
                    const sFoes = studentById.get(s.id)?.foes || []; const oFoes = studentById.get(bid)?.foes || [];
                    if (sFoes.includes(bid) || oFoes.includes(s.id)) return;
                    const key = [s.id, bid].sort().join('|'); if (seenPairs.has(key)) return; seenPairs.add(key);
                    if (wants.get(bid)?.has(s.id)) mutualPairs.push([s.id, bid]);
                    else oneWayPairs.push([s.id, bid]);
                  });
                });
                const pairPriority = (pair) => {
                  if (!pair || pair.length !== 2) return 0;
                  const [a, b] = pair;
                  const sa = studentById.get(a) || {};
                  const sb = studentById.get(b) || {};
                  const degA = ((sa.foes?.length || 0) * 2) + buddyCount(sa) + (teacherDistanceWanted.has(a) ? 2 : 0);
                  const degB = ((sb.foes?.length || 0) * 2) + buddyCount(sb) + (teacherDistanceWanted.has(b) ? 2 : 0);
                  return degA + degB;
                };
                mutualPairs.sort((a, b) => pairPriority(b) - pairPriority(a));
                oneWayPairs.sort((a, b) => pairPriority(b) - pairPriority(a));
                const pairs = [...mutualPairs, ...oneWayPairs];

                const combinations = (arr, k) => { const result = []; const pick = (start, buf) => { if (buf.length === k) { result.push(buf.slice()); return; } for (let i = start; i <= arr.length - (k - buf.length); i++) { buf.push(arr[i]); pick(i + 1, buf); buf.pop(); } }; if (k > 0) pick(0, []); return result; };
                const assignments = {};
                const assignedStudents = new Set(fixedStudentIds);

                const tryAssignMultiBuddy = (center) => {
                  if (outOfTime()) return;
                  if (assignedStudents.has(center.id) || fixedStudentIds.has(center.id)) return;
                  const buddyCandidates = getBuddyList(center).filter(bid => studentById.has(bid)).filter(bid => !assignedStudents.has(bid) && !fixedStudentIds.has(bid));
                  if (buddyCandidates.length < 2) return;
                  const centerSeats = Array.from(availableSet).sort((a, b) => {
                    const da = placementScore(center.id, a);
                    const db = placementScore(center.id, b);
                    if (da !== db) return da - db;
                    return seatSorter(a, b);
                  });
                  for (const sId of centerSeats) {
                    if (outOfTime()) return;
                    if (!availableSet.has(sId)) continue;
                    if (violatesPlacement(center.id, sId)) continue;
                    const neighborSeats = neighborsOf(sId).sort(seatSorter);
                    if (neighborSeats.length < 2) continue;
                    const maxAssignable = Math.min(neighborSeats.length, buddyCandidates.length);
                    for (let take = maxAssignable; take >= 2; take--) {
                      if (outOfTime()) return;
                      const seatCombos = combinations(neighborSeats, take);
                      for (const seatCombo of seatCombos) {
                        if (outOfTime()) return;
                        const usedBuddies = new Set(); const assignOrder = [];
                        const attempt = (idx) => {
                          if (outOfTime()) return false;
                          if (idx === seatCombo.length) {
                            const extrasForCenter = {}; seatCombo.forEach((sid, index) => { extrasForCenter[sid] = assignOrder[index]; });
                            if (violatesPlacement(center.id, sId, extrasForCenter)) return false;
                            for (let i = 0; i < seatCombo.length; i++) {
                              const buddyId = assignOrder[i]; const buddySeat = seatCombo[i];
                              const extras = { [sId]: center.id }; for (let j = 0; j < seatCombo.length; j++) { if (i === j) continue; extras[seatCombo[j]] = assignOrder[j]; }
                              if (violatesPlacement(buddyId, buddySeat, extras)) return false;
                            }
                            assignments[sId] = center.id; availableSet.delete(sId); assignedStudents.add(center.id); occupied.set(sId, center.id); seatByStudent.set(center.id, sId);
                            seatCombo.forEach((sid, index) => {
                              const buddyId = assignOrder[index];
                              assignments[sid] = buddyId;
                              availableSet.delete(sid);
                              assignedStudents.add(buddyId);
                              occupied.set(sid, buddyId);
                              seatByStudent.set(buddyId, sid);
                            });
                            return true;
                          }
                          const currentSeat = seatCombo[idx];
                          for (const buddyId of buddyCandidates) {
                            if (usedBuddies.has(buddyId)) continue;
                            const extras = { [sId]: center.id }; for (let j = 0; j < assignOrder.length; j++) { extras[seatCombo[j]] = assignOrder[j]; }
                            if (violatesPlacement(buddyId, currentSeat, extras)) continue;
                            usedBuddies.add(buddyId); assignOrder.push(buddyId);
                            if (attempt(idx + 1)) return true;
                            assignOrder.pop(); usedBuddies.delete(buddyId);
                          }
                          return false;
                        };
                        if (attempt(0)) return;
                      }
                    }
                  }
                };
                const multiBuddyStudents = state.students
                  .filter(s => buddyCount(s) > 1)
                  .sort((a, b) => buddyCount(b) - buddyCount(a));
                for (const student of multiBuddyStudents) {
                  if (outOfTime()) break;
                  tryAssignMultiBuddy(student);
                }

                const pairPlacementScore = (aId, seatA, bId, seatB) => {
                  let cost = 0;
                  cost += teacherPenalty(aId, seatA);
                  cost += teacherPenalty(bId, seatB);
                  cost += adjacencyCost(aId, bId, seatA, seatB);

                  const nA = seatNeighbors(seatA);
                  for (const nb of nA) {
                    if (nb === seatB) continue;
                    const occ = occupied.get(nb);
                    if (!occ || occ === 'TEACHER') continue;
                    cost += adjacencyCost(aId, occ, seatA, nb);
                  }
                  const nB = seatNeighbors(seatB);
                  for (const nb of nB) {
                    if (nb === seatA) continue;
                    const occ = occupied.get(nb);
                    if (!occ || occ === 'TEACHER') continue;
                    cost += adjacencyCost(bId, occ, seatB, nb);
                  }

                  cost += foeDistanceCost(aId, seatA, bId);
                  cost += foeDistanceCost(bId, seatB, aId);
                  cost -= buddyDistanceBonus(aId, seatA, bId);
                  cost -= buddyDistanceBonus(bId, seatB, aId);
                  return cost;
                };

                const seatPairCandidates = () => {
                  const seats = Array.from(availableSet).sort(seatSorter);
                  const out = [];
                  for (const sId of seats) {
                    const nbs = neighborsOf(sId);
                    for (const nb of nbs) {
                      if (!availableSet.has(nb)) continue;
                      if (seatSorter(sId, nb) >= 0) continue;
                      out.push([sId, nb]);
                    }
                  }
                  return out;
                };

                for (const [a, b] of pairs) {
                  if (outOfTime()) break;
                  if (assignedStudents.has(a) || assignedStudents.has(b)) continue;

                  let best = null;
                  let bestScore = Infinity;
                  const candidates = seatPairCandidates();
                  for (let idx = 0; idx < candidates.length; idx++) {
                    if (idx % 30 === 0 && outOfTime()) break;
                    const [s1, s2] = candidates[idx];

                    if (!violatesPlacement(a, s1, { [s2]: b }) && !violatesPlacement(b, s2, { [s1]: a })) {
                      const score = pairPlacementScore(a, s1, b, s2);
                      if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && Math.random() < 0.5)) {
                        bestScore = score;
                        best = { seatA: s1, seatB: s2 };
                      }
                    }
                    if (!violatesPlacement(a, s2, { [s1]: b }) && !violatesPlacement(b, s1, { [s2]: a })) {
                      const score = pairPlacementScore(a, s2, b, s1);
                      if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && Math.random() < 0.5)) {
                        bestScore = score;
                        best = { seatA: s2, seatB: s1 };
                      }
                    }
                  }

                  if (best) {
                    assignments[best.seatA] = a;
                    assignments[best.seatB] = b;
                    availableSet.delete(best.seatA);
                    availableSet.delete(best.seatB);
                    assignedStudents.add(a);
                    assignedStudents.add(b);
                    occupied.set(best.seatA, a);
                    occupied.set(best.seatB, b);
                    seatByStudent.set(a, best.seatA);
                    seatByStudent.set(b, best.seatB);
                  }
                }

                const remainingStudents = state.students
                  .filter(s => !assignedStudents.has(s.id))
                  .slice()
                  .sort((a, b) => {
                    const degA = ((a.foes?.length || 0) * 2) + buddyCount(a) + (teacherDistanceWanted.has(a.id) ? 2 : 0);
                    const degB = ((b.foes?.length || 0) * 2) + buddyCount(b) + (teacherDistanceWanted.has(b.id) ? 2 : 0);
                    if (degA !== degB) return degB - degA;
                    return String(a.id || '').localeCompare(String(b.id || ''));
                  });
                const unplaced = [];
                for (const student of remainingStudents) {
                  if (!availableSet.size) { unplaced.push(student); continue; }
                  let bestSeat = null;
                  let bestScore = Infinity;
                  for (const seatKey of availableSet) {
                    if (violatesFoe(student.id, seatKey)) continue;
                    const score = placementScore(student.id, seatKey);
                    if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && Math.random() < 0.5)) {
                      bestScore = score;
                      bestSeat = seatKey;
                    }
                  }
                  if (!bestSeat) {
                    for (const seatKey of availableSet) {
                      const score = placementScore(student.id, seatKey);
                      if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) <= 1e-9 && Math.random() < 0.5)) {
                        bestScore = score;
                        bestSeat = seatKey;
                      }
                    }
                  }
                  if (!bestSeat) { unplaced.push(student); continue; }
                  assignments[bestSeat] = student.id;
                  availableSet.delete(bestSeat);
                  assignedStudents.add(student.id);
                  occupied.set(bestSeat, student.id);
                  seatByStudent.set(student.id, bestSeat);
                }

                let finalSeatMap = new Map();
                activeIds.forEach(id => { finalSeatMap.set(id, null); });
                if (teacherSeatId) finalSeatMap.set(teacherSeatId, 'TEACHER');
                for (const id of fixedSeats) { if (finalSeatMap.has(id)) finalSeatMap.set(id, state.seats[id]); }
                Object.entries(assignments).forEach(([sid, pid]) => { if (finalSeatMap.has(sid)) finalSeatMap.set(sid, pid || null); });

                if (unplaced.length) {
                  for (const stu of unplaced) {
                    if (outOfTime()) break;
                    const emptySeat = activeIds.find(sid =>
                      sid !== teacherSeatId
                      && !finalSeatMap.get(sid)
                      && !violatesPlacement(stu.id, sid)
                    );
                    if (emptySeat) { finalSeatMap.set(emptySeat, stu.id); }
                  }
                }

                const lockedSeatIds = new Set(fixedSeats);
                if (teacherSeatId) lockedSeatIds.add(teacherSeatId);
                const studentMap = new Map(state.students.map(s => [s.id, s]));
                const mutableSeatIds = activeIds.filter(id => !lockedSeatIds.has(id));
                const mutableSeatsCount = mutableSeatIds.length;
                let annealResult = null;
                let exactResult = null;

                let bestMap = finalSeatMap;
                let bestCost = countConflicts(finalSeatMap, activeSet, studentMap, mergedPairs);

                if (smallClass && mutableSeatsCount >= 4 && !outOfTime()) {
                  const seedBase = (Date.now() ^ (mutableSeatsCount * 2654435761)) >>> 0;
                  const maxRandomStarts = Math.min(10, Math.max(4, Math.floor(timeLeftMs() / 200)));
                  const baseMap = finalSeatMap;
                  for (let r = 0; r < maxRandomStarts; r++) {
                    if (outOfTime()) break;
                    const rng = createSeededRandom(seedBase + r * 101);
                    const candidate = randomizeSeatMap(baseMap, mutableSeatIds, rng);
                    const cost = countConflicts(candidate, activeSet, studentMap, mergedPairs);
                    if (cost < bestCost - 1e-9) {
                      bestCost = cost;
                      bestMap = candidate;
                    }
                  }
                }

                const tryExact = smallClass
                  ? (mutableSeatsCount <= 16 && studentCount <= 20)
                  : (mutableSeatsCount <= 12 && studentCount <= 18);
                if (tryExact) {
                  if (outOfTime()) {
                    exactResult = null;
                  } else {
                    const exactBudgetCap = smallClass ? 2000 : 2500;
                    const exactBudgetMs = Math.min(exactBudgetCap, Math.floor(timeLeftMs()));
                    if (exactBudgetMs >= 120) {
                      exactResult = exactOptimizeSeatMap(
                        bestMap,
                        activeIds,
                        studentMap,
                        lockedSeatIds,
                        {
                          timeLimitMs: exactBudgetMs,
                        }
                      );
                      if (exactResult?.map instanceof Map) {
                        bestMap = exactResult.map;
                        bestCost = Number.isFinite(exactResult.bestCost)
                          ? exactResult.bestCost
                          : countConflicts(bestMap, activeSet, studentMap, mergedPairs);
                      }
                    }
                  }
                }

                const minRunBudget = smallClass ? 250 : 350;
                const maxRuns = smallClass ? 12 : 8;
                const remainingForAnneal = Math.floor(timeLeftMs());
                const polishReserveMs = remainingForAnneal >= (minRunBudget + (smallClass ? 450 : 300))
                  ? (smallClass ? 320 : 220)
                  : 0;
                const annealDeadlineTs = deadlineTs - polishReserveMs;
                const timeLeftForAnneal = () => Math.max(0, annealDeadlineTs - nowMs());
                const annealBudgetMs = Math.floor(timeLeftForAnneal());
                const runs = annealBudgetMs >= minRunBudget
                  ? Math.min(maxRuns, Math.max(1, Math.floor(annealBudgetMs / minRunBudget)))
                  : 0;
                let anyAnnealLimit = false;

                if (!runs || outOfTime()) {
                  annealResult = { map: bestMap, bestCost, timeLimitHit: false };
                } else {
                  const baseShuffle = Math.max(8, Math.floor(mutableSeatIds.length * (smallClass ? 6 : 5)));
                  for (let r = 0; r < runs; r++) {
                    if (outOfTime()) break;
                    const budgetLeft = Math.floor(timeLeftForAnneal());
                    const runsRemaining = runs - r;
                    if (budgetLeft < 120 || runsRemaining <= 0) break;
                    const perRunBudget = Math.max(120, Math.floor(budgetLeft / runsRemaining));
                    const seed = (Date.now() + r * 101) >>> 0;
                    const rng = createSeededRandom(seed);
                    const startMap = (r === 0)
                      ? bestMap
                      : perturbSeatMap(bestMap, mutableSeatIds, rng, baseShuffle * (1 + r));
                    const res = optimizeSeatMapWithAnnealing(
                      startMap,
                      activeIds,
                      studentMap,
                      lockedSeatIds,
                      {
                        timeLimitMs: perRunBudget,
                        randomFn: rng
                      }
                    );
                    const resCost = res?.bestCost ?? countConflicts(res?.map || bestMap, activeSet, studentMap, mergedPairs);
                    const resMap = res?.map instanceof Map ? res.map : bestMap;
                    if (resCost < bestCost) {
                      bestCost = resCost;
                      bestMap = resMap;
                    }
                    if (res?.timeLimitHit) {
                      anyAnnealLimit = true;
                    }
                  }
                  annealResult = { map: bestMap, bestCost, timeLimitHit: anyAnnealLimit };
                }
                finalSeatMap = bestMap;

                const polishBudgetMs = Math.floor(timeLeftMs());
                if (polishBudgetMs >= 120 && !outOfTime()) {
                  const polish = improveSeatMapWithBestSwaps(finalSeatMap, activeIds, studentMap, lockedSeatIds, { maxPasses: 20, timeLimitMs: polishBudgetMs });
                  if (polish?.map instanceof Map && Number.isFinite(polish.bestCost) && polish.bestCost < (bestCost - 1e-9)) {
                    finalSeatMap = polish.map;
                    bestMap = polish.map;
                    bestCost = polish.bestCost;
                    if (annealResult) {
                      annealResult.map = bestMap;
                      annealResult.bestCost = bestCost;
                    }
                  }
                }

                const repairBudgetMs = Math.floor(timeLeftMs());
                if (repairBudgetMs >= 120 && !outOfTime()) {
                  const repair = improveSeatMapWithWorstStudents(
                    finalSeatMap,
                    activeIds,
                    studentMap,
                    lockedSeatIds,
                    {
                      maxRounds: smallClass ? 6 : 3,
                      maxStudents: smallClass ? 6 : 4,
                      timeLimitMs: repairBudgetMs,
                    }
                  );
                  if (repair?.map instanceof Map && Number.isFinite(repair.bestCost) && repair.bestCost < (bestCost - 1e-9)) {
                    finalSeatMap = repair.map;
                    bestMap = repair.map;
                    bestCost = repair.bestCost;
                    if (annealResult) {
                      annealResult.map = bestMap;
                      annealResult.bestCost = bestCost;
                    }
                  }
                }

                let teacherDistanceSatisfied = true;
                if (teacherDistanceConds.length && teacherSeatId) {
                  teacherDistanceSatisfied = teacherDistanceConds.every(cond => {
                    const seatEntry = [...finalSeatMap.entries()].find(([, sid]) => sid === cond.studentId);
                    if (!seatEntry) return false;
                    const seatRow = parseInt(seatEntry[0].split('-')[0], 10);
                    const dist = activeRowDistance(activeRows, teacherRow, seatRow);
                    return dist !== null && dist <= cond.maxDistance;
                  });
                }

                const newSeats = {};
                finalSeatMap.forEach((val, id) => { newSeats[id] = val || null; });
                state.seats = newSeats;
                renderSeats({ skipOptimalMark: true });
                refreshUnseated();
                if (Number.isFinite(bestCost)) {
                  state.optimalScore = Number.isFinite(bestCost) ? -bestCost : null;
                  state.optimalScoreStale = false;
                  updateSidebarScore();
                }

                if (unplaced.length) {
                  const confAfter = countConflicts(new Map(Object.entries(state.seats)), activeSet, new Map(state.students.map(s => [s.id, s])), mergedPairs);
                  if (confAfter > 0) {
                    console.warn(`${unplaced.length} Lernende mussten vorläufig gesetzt werden; ${confAfter} Konflikte verbleiben.`);
                    showMessage(`${unplaced.length} Lernende mussten vorläufig gesetzt werden. Es bestehen noch ${confAfter} Konflikte.`, 'warn', { presentation: 'toast', durationMs: 7000 });
                  }
                }
                if (teacherDistanceConds.length && !teacherDistanceSatisfied) {
                  showMessage('Die Bedingung zum maximalen Abstand zur Lehrkraft konnte nicht vollständig erfüllt werden.', 'warn', { presentation: 'toast', durationMs: 7000 });
                }
              } finally {
                fadeOutSuggestProgress();
              }
            };
            if (typeof requestAnimationFrame === 'function') {
              requestAnimationFrame(() => requestAnimationFrame(runSuggestion));
            } else {
              setTimeout(runSuggestion, 0);
            }
          });

          if (els.flipPerspective) {
            applyPerspectiveView();
            els.flipPerspective.addEventListener('click', () => {
              state.perspectiveFlipped = !state.perspectiveFlipped;
              applyPerspectiveView();
            });
          }

          if (els.courseRosterResetButton) {
            els.courseRosterResetButton.addEventListener('click', () => {
              if (els.courseRosterResetButton.disabled) return;
              void resetCourseRoster();
            });
          }
          els.courseGradeOverlayReset?.addEventListener('click', () => {
            if (els.courseGradeOverlayReset.disabled) return;
            void resetCourseRoster();
          });
          if (els.gradeRosterImportTrigger) {
            els.gradeRosterImportTrigger.addEventListener('click', () => {
              if (isCourseSeatplanMode() || els.gradeRosterImportTrigger.disabled) return;
              if (!els.gradeRosterImportMenu) return;
              if (!els.gradeRosterImportMenu.hidden) {
                closeGradeRosterImportMenu();
                return;
              }
              els.gradeRosterImportMenu.hidden = false;
              els.gradeRosterImportTrigger.setAttribute('aria-expanded', 'true');
              if (gradeRosterCoursesState === 'ready' && gradeRosterCourses.length) {
                renderGradeRosterDropdownCourses(gradeRosterCourses);
                return;
              }
              showGradeRosterImportMessage('Notenkurse werden geladen …');
              requestGradeRosterCourses({ interactive: true });
            });
          }

          if (typeof ResizeObserver === 'function' && els.csvDropZone) {
            const observer = new ResizeObserver(() => renderGradeRosterPills());
            observer.observe(els.csvDropZone);
          }
          requestGradeRosterCourses();

          document.addEventListener('click', (event) => {
            if (event.target instanceof Element && !event.target.closest('.grade-roster-import')) {
              closeGradeRosterImportMenu();
            }
          });

          document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape' || els.gradeRosterImportMenu?.hidden !== false) return;
            closeGradeRosterImportMenu();
            els.gradeRosterImportTrigger?.focus();
          });

          if (els.adjustGrid) {
            els.adjustGrid.addEventListener('click', () => showGridDialog());
          }

          if (els.gridDialogForm) {
            els.gridDialogRows.addEventListener('input', renderGridDialogPreview);
            els.gridDialogCols.addEventListener('input', renderGridDialogPreview);
            els.gridDialogEdgeButtons.forEach(button => {
              button.addEventListener('click', () => changeGridDialogEdge(button.dataset.gridEdge, button.dataset.gridEdgeAction));
            });
            els.gridDialogForm.addEventListener('submit', e => {
              e.preventDefault();
              if (!gridDialogDraft || !els.gridDialogRows.validity.valid || !els.gridDialogCols.validity.valid) return;
              applyGridDimensions(els.gridDialogRows.valueAsNumber, els.gridDialogCols.valueAsNumber, gridDialogDraft);
              closeGridDialog();
            });
          }

          if (els.gridDialogCancel) {
            els.gridDialogCancel.addEventListener('click', () => closeGridDialog());
          }

          if (els.gridDialogMinimum) {
            els.gridDialogMinimum.addEventListener('click', () => {
              minimizeGridToActiveBounds();
              closeGridDialog();
            });
          }

          if (els.gridDialog) {
            els.gridDialog.addEventListener('cancel', e => {
              e.preventDefault();
              closeGridDialog();
            });
          }

          els.resetLearners.addEventListener('click', () => {
            const teacherSeat = Object.entries(state.seats).find(([, sid]) => sid === 'TEACHER');
            const teacherSeatId = teacherSeat ? teacherSeat[0] : null;
            const nextSeats = {};
            Object.keys(state.seats).forEach(id => {
              nextSeats[id] = (teacherSeatId && id === teacherSeatId) ? 'TEACHER' : null;
            });
            state.seats = nextSeats;
            if (teacherSeatId) removeMergesInvolving([teacherSeatId]);
            renderSeats();
            refreshUnseated();
          });

          els.resetRaster.addEventListener('click', () => {
            state.activeSeats = new Set();
            state.seats = {};
            state.mergedPairs = new Set();
            buildGrid();
            refreshUnseated();
          });

          const handleViewportChange = () => {
            updateGridViewportMode();
          };
          window.addEventListener('resize', handleViewportChange);
          if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', handleViewportChange);
            window.visualViewport.addEventListener('scroll', () => scheduleCourseGradePickerPosition(), { passive: true });
          }
          if (typeof ResizeObserver === 'function' && els.gridWrap) {
            const observer = new ResizeObserver(handleViewportChange);
            observer.observe(els.gridWrap);
          }

          if (TUTORIAL_DEMO_MODE) {
            state.students = [
              { id: '01', first: 'Alex', last: 'Beispiel', genderPref: 'm', performanceFlair: 'P1', buddies: ['02'], foes: [] },
              { id: '02', first: 'Sam', last: 'Muster', genderPref: 'w', performanceFlair: 'P1', buddies: ['01'], foes: [] },
              { id: '03', first: 'Kim', last: 'Demo', genderPref: 'w', performanceFlair: 'P2', buddies: [], foes: ['04'] },
              { id: '04', first: 'Robin', last: 'Test', genderPref: 'm', performanceFlair: 'P2', buddies: [], foes: ['03'] },
              { id: '05', first: 'Mika', last: 'Probe', genderPref: 'm', performanceFlair: 'P3', buddies: ['06'], foes: [] },
              { id: '06', first: 'Toni', last: 'Beispiel', genderPref: 'w', performanceFlair: 'P3', buddies: ['05'], foes: [] },
              { id: '07', first: 'Jona', last: 'Muster', genderPref: 'm', performanceFlair: 'P4', buddies: [], foes: [] },
              { id: '08', first: 'Noa', last: 'Demo', genderPref: 'w', performanceFlair: 'P4', buddies: [], foes: [] },
            ];
            state.csvName = 'Tutorial-Beispielklasse';
            state.headers = ['Nachname', 'Vorname'];
            state.gridRows = 3;
            state.gridCols = 5;
            state.activeSeats = new Set([
              '1-1', '1-2', '1-4', '1-5',
              '2-1', '2-2', '2-4', '2-5',
              '3-1', '3-2', '3-4', '3-5',
            ]);
            state.seats = {
              '1-1': 'TEACHER',
              '1-4': '01',
              '1-5': '02',
              '2-1': '03',
              '2-2': '04',
              '2-4': '05',
              '2-5': '06',
            };
            state.mergedPairs = new Set([pairKey('1-4', '1-5'), pairKey('2-4', '2-5')]);
            state.conditions.teacherDistances = { '03': 2 };
            state.conditions.genderAlternation = true;
            state.lastActionWasPlanSave = true;
            updateCsvStatusDisplay();
          }
          buildGrid();
          refreshUnseated();
        })();
