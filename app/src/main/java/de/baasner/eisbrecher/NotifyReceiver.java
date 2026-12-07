package de.baasner.eisbrecher;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** Zeigt eine geplante Benachrichtigung an (Frachter, Forschung, Glücksrad …) */
public class NotifyReceiver extends BroadcastReceiver {
    static final String CHANNEL = "eisbrecher";

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = c.getSystemService(NotificationManager.class);
            if (nm.getNotificationChannel(CHANNEL) == null)
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Spiel-Hinweise", NotificationManager.IMPORTANCE_DEFAULT));
        }
    }

    @Override
    public void onReceive(Context c, Intent i) {
        ensureChannel(c);
        Intent open = new Intent(c, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notify).setContentTitle(i.getStringExtra("title")).setContentText(i.getStringExtra("text"))
                .setStyle(new Notification.BigTextStyle().bigText(i.getStringExtra("text"))).setAutoCancel(true).setContentIntent(pi);
        try { c.getSystemService(NotificationManager.class).notify(i.getIntExtra("id", 0), b.build()); } catch (SecurityException e) { /* keine Erlaubnis */ }
    }
}
