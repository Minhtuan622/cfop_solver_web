package com.minhtuan622.cubivance;

import android.graphics.Color;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.ColorUtils;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Nền cửa sổ nằm sau thanh trạng thái và thanh điều hướng, theo màu trang của app. */
@CapacitorPlugin(name = "WindowColor")
public class WindowColorPlugin extends Plugin {

    private Integer color;

    @PluginMethod
    public void set(PluginCall call) {
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException error) {
            call.reject("color");
            return;
        }
        getActivity().runOnUiThread(() -> {
            apply();
            call.resolve();
        });
    }

    /**
     * Xoay máy hay đổi sáng/tối của máy thì Capacitor đặt lại nền và màu chữ thanh trạng thái theo máy
     * (app tối trên máy sáng thành chữ đen trên nền đen), nên đặt lại cả hai theo màu của app sau đó.
     */
    void applyAfterSystem() {
        apply();
        getActivity().getWindow().getDecorView().post(this::apply);
    }

    private void apply() {
        if (color == null) return;
        Window window = getActivity().getWindow();
        View decor = window.getDecorView();
        decor.setBackgroundColor(color);
        boolean light = ColorUtils.calculateLuminance(color) > 0.5;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, decor);
        bars.setAppearanceLightStatusBars(light);
        bars.setAppearanceLightNavigationBars(light);
    }
}
