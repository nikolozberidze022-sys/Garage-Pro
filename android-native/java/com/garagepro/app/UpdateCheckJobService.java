package com.garagepro.app;

import android.app.job.JobParameters;
import android.app.job.JobService;

/**
 * Persisted Periodic JobService for Background App Update Notifications (GitHub APK builds only).
 */
public class UpdateCheckJobService extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
        if (BuildConfig.IS_PLAY_STORE) {
            jobFinished(params, false);
            return false;
        }
        final JobParameters jobParams = params;
        new Thread(() -> {
            try {
                UpdateCheckReceiver.ensureAlarmArmed(getApplicationContext());
                UpdateCheckReceiver.performCheckSync(getApplicationContext(), false);
            } catch (Throwable ignored) {
            } finally {
                jobFinished(jobParams, false);
            }
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return !BuildConfig.IS_PLAY_STORE;
    }
}
