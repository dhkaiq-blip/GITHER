package com.skysyncisp.dode;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Build;
import android.print.PrintManager;
import android.print.PrintAttributes;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.io.*;
import java.net.URL;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
  private WebView view;
  private final ExecutorService pool=Executors.newSingleThreadExecutor();
  private static final String START="https://appassets.androidplatform.net/index.html";
  private static final String PATH="/admin/api/index\\.php/api/(login|auth|index/user|user|user/activationData/[1-9][0-9]*|user/activate|list/profile/[1-9][0-9]*)";
  private String pendingCsv;
  @Override public void onCreate(Bundle saved){
    super.onCreate(saved);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    view=new WebView(this);
    view.setBackgroundColor(0xfff4f7fb);
    setContentView(view);
    if(Build.VERSION.SDK_INT>=35) view.setOnApplyWindowInsetsListener((v,insets)->{
      android.graphics.Insets e=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
      v.setPadding(e.left,e.top,e.right,e.bottom);return WindowInsets.CONSUMED;
    });
    WebSettings settings=view.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    settings.setSaveFormData(false);
    view.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    view.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest r){
        Uri u=r.getUrl();
        if(r.hasGesture() && "https".equals(u.getScheme()) && "wa.me".equals(u.getHost())){
          try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){notice("تعذّر فتح واتساب");}
        }
        return true;
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView web,WebResourceRequest r){
        Uri uri=r.getUrl();
        String path=uri.getPath();
        if("https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getAuthority()) && path!=null && path.matches("/[a-z0-9.-]+\\.(html|css|js|svg|woff2)")){
          String mime=path.endsWith(".js")?"application/javascript":path.endsWith(".woff2")?"font/woff2":path.endsWith(".svg")?"image/svg+xml":path.endsWith(".css")?"text/css":"text/html";
          try{return new WebResourceResponse(mime,path.endsWith(".woff2")?null:"UTF-8",getAssets().open(path.substring(1)));}catch(IOException ignored){}
        }
        return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));
      }
    });
    view.addJavascriptInterface(new Bridge(),"Native");
    view.loadUrl(START);
    if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
  }
  private void notice(String s){runOnUiThread(()->Toast.makeText(this,s,Toast.LENGTH_LONG).show());}
  private void back(){view.evaluateJavascript("!!(window.goBack && window.goBack())",r->{if(!"true".equals(r))finish();});}
  @Override public void onBackPressed(){back();}
  @Override public void onDestroy(){pool.shutdownNow();view.removeJavascriptInterface("Native");view.destroy();super.onDestroy();}
  private class Bridge {
    @JavascriptInterface public void printPage(){
      runOnUiThread(()->{
        PrintManager print=(PrintManager)getSystemService(PRINT_SERVICE);
        print.print("DODE",view.createPrintDocumentAdapter("DODE"),new PrintAttributes.Builder().build());
      });
    }
    @JavascriptInterface public void save(String name,String text){
      if(!name.matches("DODE-(ledger|users)-[0-9-]+\\.csv"))return;
      runOnUiThread(()->{
        if(pendingCsv!=null)return;
        pendingCsv=text;
        try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/csv").putExtra(Intent.EXTRA_TITLE,name),15);}
        catch(Exception e){pendingCsv=null;notice("تعذّر فتح نافذة الحفظ");}
      });
    }
    @JavascriptInterface public void request(String input){
      if(input.length()>65536)return;
      pool.execute(()->send(input));
    }
  }
  @Override public void onActivityResult(int code,int result,Intent intent){
    super.onActivityResult(code,result,intent);
    if(code!=15)return;
    String csv=pendingCsv;pendingCsv=null;
    if(result==RESULT_OK && intent!=null && intent.getData()!=null && csv!=null){
      try(OutputStream s=getContentResolver().openOutputStream(intent.getData())){
        s.write(csv.getBytes(StandardCharsets.UTF_8));notice("تم حفظ السجل");
      }catch(Exception e){notice("تعذّر حفظ السجل");}
    }
  }
  private void send(String input){
    HttpsURLConnection c=null;int id=-1,status=0;String body="";
    try{
      JSONObject req=new JSONObject(input);
      id=req.getInt("id");
      URL url=new URL(req.getString("url"));
      if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||url.getQuery()!=null||url.getRef()!=null||!url.getPath().matches(PATH))return;
      String token=req.getString("token"),payload=req.getString("payload");
      c=(HttpsURLConnection)url.openConnection();
      c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setConnectTimeout(10000);c.setReadTimeout(20000);
      c.setRequestProperty("Accept","application/json");
      if(!token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);
      if(!payload.isEmpty()){
        c.setRequestMethod("POST");c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
        byte[] bytes=new JSONObject().put("payload",payload).toString().getBytes(StandardCharsets.UTF_8);
        c.setFixedLengthStreamingMode(bytes.length);
        try(OutputStream out=c.getOutputStream()){out.write(bytes);}
      }
      status=c.getResponseCode();
      if(status==200){
        try(InputStream s=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
          byte[] buf=new byte[16384];int n;
          while((n=s.read(buf))!=-1){if(out.size()+n>8388608)throw new IOException();out.write(buf,0,n);}
          body=out.toString("UTF-8");
        }
      }
    }catch(Exception e){status=0;}finally{if(c!=null)c.disconnect();}
    try{
      String response=new JSONObject().put("id",id).put("status",status).put("body",body).toString();
      runOnUiThread(()->{if(!isDestroyed() && START.equals(view.getUrl()))view.evaluateJavascript("window.dodeResponse("+response+")",null);});
    }catch(Exception ignored){}
  }
}
