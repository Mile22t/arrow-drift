package com.mile22t.arrowdrift;

import android.content.Intent;
import android.webkit.WebView;
import android.os.SystemClock;
import android.view.InputDevice;
import android.view.MotionEvent;
import org.json.JSONArray;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(AndroidJUnit4.class)
public class GameSmokeTest {
    private String js(WebView webView, String script) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() ->
            webView.evaluateJavascript(script, value -> { result.set(value); done.countDown(); }));
        assertTrue("JavaScript callback timed out", done.await(10, TimeUnit.SECONDS));
        return result.get();
    }

    private void touch(long downTime, int action, float[][] points) throws Exception {
        MotionEvent.PointerProperties[] properties = new MotionEvent.PointerProperties[points.length];
        MotionEvent.PointerCoords[] coords = new MotionEvent.PointerCoords[points.length];
        for (int i = 0; i < points.length; i++) {
            properties[i] = new MotionEvent.PointerProperties();
            properties[i].id = i;
            properties[i].toolType = MotionEvent.TOOL_TYPE_FINGER;
            coords[i] = new MotionEvent.PointerCoords();
            coords[i].x = points[i][0]; coords[i].y = points[i][1];
            coords[i].pressure = 1; coords[i].size = 1;
        }
        MotionEvent event = MotionEvent.obtain(downTime, SystemClock.uptimeMillis(), action,
            points.length, properties, coords, 0, 0, 1, 1, 0, 0,
            InputDevice.SOURCE_TOUCHSCREEN, 0);
        InstrumentationRegistry.getInstrumentation().sendPointerSync(event);
        event.recycle();
        Thread.sleep(100);
    }

    @Test public void bundledOfflineGameLoadsAndPlays() throws Exception {
        var instrumentation = InstrumentationRegistry.getInstrumentation();
        Intent intent = new Intent(instrumentation.getTargetContext(), MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        System.out.println("ArrowDrift test: launching activity");
        MainActivity activity = (MainActivity) instrumentation.startActivitySync(intent);
        WebView webView = activity.getGameWebView();
        long deadline = System.currentTimeMillis() + 30000;
        String ready = "false";
        while (System.currentTimeMillis() < deadline) {
            ready = js(webView, "Boolean(document.getElementById('cubeSelect')?.options.length > 100)");
            if ("true".equals(ready)) break;
            Thread.sleep(250);
        }
        System.out.println("ArrowDrift test: page ready=" + ready);
        assertEquals("Bundled game must initialize offline", "true", ready);
        assertEquals("\"Hard time trial\"", js(webView, "document.getElementById('level').textContent"));
        assertEquals("true", js(webView, "document.querySelector('aside')===null && document.querySelector('footer')===null"));
        String depthCheck;
        try (var input = instrumentation.getContext().getAssets().open("depth-check.js");
             var scanner = new java.util.Scanner(input, "UTF-8")) {
            depthCheck = scanner.useDelimiter("\\A").next();
        }
        assertEquals("3D surfaces and arrow markings must obey pixel depth, including at 2x density", "true", js(webView, depthCheck));
        assertEquals("true", js(webView, "renderer.gl.isEnabled(renderer.gl.DEPTH_TEST)"));
        JSONArray bounds = new JSONArray(js(webView,
            "(()=>{const r=document.getElementById('canvas').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,window.innerWidth]})()"));
        int[] location = new int[2];
        instrumentation.runOnMainSync(() -> webView.getLocationOnScreen(location));
        float factor = webView.getWidth() / (float) bounds.getDouble(2);
        float cx = location[0] + (float) bounds.getDouble(0) * factor;
        float cy = location[1] + (float) bounds.getDouble(1) * factor;
        String piecesBeforeGesture = js(webView, "blocks.length");
        System.out.println("ArrowDrift test: injecting two-finger gesture");
        long downTime = SystemClock.uptimeMillis();
        touch(downTime, MotionEvent.ACTION_DOWN, new float[][]{{cx-60,cy}});
        touch(downTime, MotionEvent.ACTION_POINTER_DOWN | (1 << MotionEvent.ACTION_POINTER_INDEX_SHIFT), new float[][]{{cx-60,cy},{cx+60,cy}});
        touch(downTime, MotionEvent.ACTION_MOVE, new float[][]{{cx-100,cy},{cx+100,cy}});
        touch(downTime, MotionEvent.ACTION_POINTER_UP | (1 << MotionEvent.ACTION_POINTER_INDEX_SHIFT), new float[][]{{cx-100,cy},{cx+100,cy}});
        touch(downTime, MotionEvent.ACTION_UP, new float[][]{{cx-100,cy}});
        Thread.sleep(300);
        System.out.println("ArrowDrift test: gesture completed zoom=" + js(webView, "zoom"));
        assertTrue("Real two-finger input must zoom the puzzle", Double.parseDouble(js(webView, "zoom")) > 1.4);
        assertEquals("Pinching must not release a piece", piecesBeforeGesture, js(webView, "blocks.length"));
        js(webView, "document.getElementById('gear').click()");

        assertEquals("true", js(webView, "['2×1×1','1×2×1','1×1×2','2×2×1','2×1×2','1×2×2'].every(s=>document.getElementById('cubeSelect').textContent.includes(s))"));
        assertEquals("true", js(webView, "$('settings').open && !!document.querySelector('#settings #restart') && !document.querySelector('#hint,.view-controls')"));
        assertEquals("true", js(webView, "$('shadow').value='15';$('shadow').oninput();shadowStrength===0.15"));
        assertEquals("true", js(webView, "$('blockColor').value='#37537c';$('blockColor').onchange();blockRGB.join(',')==='55,83,124'"));
        String paused = js(webView, "elapsed()");
        assertEquals("true", js(webView, "$('background').options.length===8"));
        js(webView, "$('dark').click();$('background').value='ocean';$('background').onchange()");
        assertEquals("true", js(webView, "document.documentElement.matches('.dark[data-background=ocean]')"));
        assertEquals(paused, js(webView, "elapsed()"));
        js(webView, "$('cancelSettings').click()");
        assertEquals("true", js(webView, "blockRGB.join(',')==='255,255,255' && shadowStrength===preferences.shadow/100 && !document.documentElement.classList.contains('dark')"));
        js(webView, "$('gear').click();$('restart').click()");
        assertEquals("true", js(webView, "!$('settings').open && startedAt===null"));
        assertEquals("true", js(webView,
            "(()=>{const count=blocks.length;const map=Puzzle3D.occupancy(blocks);" +
            "const piece=blocks.find(b=>Puzzle3D.canExitMap(b,map));" +
            "$('cubeSelect').value=piece.id;$('release').click();return blocks.length===count-1})()"));
        deadline = System.currentTimeMillis() + 15000;
        while (System.currentTimeMillis() < deadline && !"true".equals(js(webView, "moves.size===0 && !shuffleAnimation"))) {
            Thread.sleep(100);
        }
        assertEquals("true", js(webView, "(()=>{const before=shuffles;$('shuffle').click();return shuffles===before-1 && startedAt!==null})()"));
        deadline = System.currentTimeMillis() + 15000;
        while (System.currentTimeMillis() < deadline && !"true".equals(js(webView, "!shuffleAnimation"))) {
            Thread.sleep(100);
        }
        assertEquals("true", js(webView, "!$('shuffle').disabled && shuffles===4"));
        assertEquals("true", js(webView, "(()=>{localStorage.setItem('android-smoke','ok');return localStorage.getItem('android-smoke')==='ok'})()"));
    }
}
