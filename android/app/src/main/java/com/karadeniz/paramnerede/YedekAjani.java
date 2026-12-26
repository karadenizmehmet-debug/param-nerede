package com.karadeniz.paramnerede;

import android.app.backup.BackupAgent;
import android.app.backup.BackupDataInput;
import android.app.backup.BackupDataOutput;
import android.app.backup.FullBackupDataOutput;
import android.os.ParcelFileDescriptor;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Android'in Google yedeğine karışmaz; yalnız en son ne zaman alındığını not eder. */
public class YedekAjani extends BackupAgent {
    static final String DOSYA = "google-yedek.txt";

    @Override
    public void onFullBackup(FullBackupDataOutput cikti) throws IOException {
        super.onFullBackup(cikti); // kurallar: res/xml/yedek_kurallari.xml
        int b = cikti.getTransportFlags();
        boolean telefondanTelefona = (b & FLAG_DEVICE_TO_DEVICE_TRANSFER) != 0;
        boolean sifreli = (b & FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED) != 0;
        // Şifreleme yoksa kurallar gereği veri gönderilmez, yedek alınmış sayılmaz.
        if (telefondanTelefona || !sifreli || !new File(getFilesDir(), "veri.json").exists()) return;
        try (FileOutputStream o = new FileOutputStream(new File(getFilesDir(), DOSYA))) {
            o.write(String.valueOf(System.currentTimeMillis()).getBytes(StandardCharsets.US_ASCII));
        }
    }

    @Override
    public void onBackup(ParcelFileDescriptor eski, BackupDataOutput veri, ParcelFileDescriptor yeni) { }

    @Override
    public void onRestore(BackupDataInput veri, int surum, ParcelFileDescriptor yeni) { }
}
