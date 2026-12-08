package com.garagepro.app;

import android.app.job.JobParameters;
import android.app.job.JobService;

/**
 * Persisted Periodic JobService for Background App Update Notifications.
 * Runs automatically via Android JobScheduler every ~15 minutes whenever network is available,
 * even when Garage PRO is completely closed, swiped from Recents, or after device reboot.
 */
public class UpdateCheckJobService extends JobService {
    @Override
    public boolean onStartJob(JobParameters params) {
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
        return true;
    }
}
