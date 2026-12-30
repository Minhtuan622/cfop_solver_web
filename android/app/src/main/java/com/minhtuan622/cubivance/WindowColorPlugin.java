package com.minhtuan622.cubivance;

import android.graphics.Color;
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

    /** Xoay máy hay đổi sáng/tối của máy thì Capacitor đặt lại nền theo máy, nên đặt lại màu của app sau đó. */
    void apply() {
        if (color != null) getActivity().getWindow().getDecorView().setBackgroundColor(color);
    }
}
