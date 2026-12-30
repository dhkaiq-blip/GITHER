using System;
using System.IO;
using System.Text;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Reflection;
[assembly: AssemblyTitle("DODE")]
[assembly: AssemblyProduct("DODE")]
[assembly: AssemblyVersion("1.0.0.0")]

internal class RequestPacket {
  public int id{get;set;}
  public string url{get;set;}
  public string payload{get;set;}
  public string token{get;set;}
}
internal sealed class Dode : Form {
  const string Home="https://dode.invalid/index.html";
  const string Routes=@"^/admin/api/index\.php/api/(login|auth|index/user|user|user/activationData/[1-9][0-9]*|user/activate|list/profile/[1-9][0-9]*)$";
  readonly WebView2 view=new WebView2();
  readonly HttpClient http=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false,AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate}){Timeout=TimeSpan.FromSeconds(30),MaxResponseContentBufferSize=8388608};
  readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=20000000};
  Dode(){
    Text="DODE  |  إدارة المشتركين";
    Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    MinimumSize=new System.Drawing.Size(720,560);
    Size=new System.Drawing.Size(1360,880);
    StartPosition=FormStartPosition.CenterScreen;
    view.Dock=DockStyle.Fill;
    view.AllowExternalDrop=false;
    Controls.Add(view);
    FormClosed+=delegate{http.Dispose();};
    Shown+=Start;
  }
  async void Start(object sender,EventArgs e){
    try{
      var data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"DODE","Browser");
      var env=await CoreWebView2Environment.CreateAsync(null,data);
      await view.EnsureCoreWebView2Async(env);
      var web=view.CoreWebView2;
      web.SetVirtualHostNameToFolderMapping("dode.invalid",Path.Combine(Application.StartupPath,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
      web.Settings.IsPasswordAutosaveEnabled=false;
      web.Settings.IsGeneralAutofillEnabled=false;
      web.Settings.AreDevToolsEnabled=false;
      web.Settings.AreDefaultContextMenusEnabled=false;
      web.NavigationStarting+=(s,a)=>{if(a.Uri!=Home)a.Cancel=true;};
      web.NewWindowRequested+=(s,a)=>{
        a.Handled=true;
        Uri uri;
        if(a.IsUserInitiated && Uri.TryCreate(a.Uri,UriKind.Absolute,out uri) && uri.Scheme=="https" && uri.Host=="wa.me"){
          try{System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});}catch{MessageBox.Show("تعذّر فتح واتساب");}
        }
      };
      web.WebMessageReceived+=Receive;
      web.Navigate(Home);
    }catch(Exception err){
      MessageBox.Show("تعذّر فتح DODE. تحقق من تثبيت Microsoft Edge WebView2 Runtime ومن فك ضغط جميع الملفات.\n"+err.Message,"DODE");Close();
    }
  }
  async void Receive(object sender,CoreWebView2WebMessageReceivedEventArgs args){
    if(args.Source!=Home)return;
    int id=-1,status=0;string body="";
    try{
      if(args.WebMessageAsJson.Length>65536)return;
      var p=json.Deserialize<RequestPacket>(args.WebMessageAsJson);id=p.id;
      var uri=new Uri(p.url);
      if(uri.Scheme!="https" || uri.UserInfo!="" || uri.Query!="" || uri.Fragment!="" || !Regex.IsMatch(uri.AbsolutePath,Routes))return;
      bool post=!String.IsNullOrEmpty(p.payload);
      using(var req=new HttpRequestMessage(post?HttpMethod.Post:HttpMethod.Get,uri)){
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
        if(!String.IsNullOrEmpty(p.token))req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",p.token);
        if(post)req.Content=new StringContent(json.Serialize(new {payload=p.payload}),Encoding.UTF8,"application/json");
        using(var result=await http.SendAsync(req)){
          status=(int)result.StatusCode;
          if(result.IsSuccessStatusCode)body=await result.Content.ReadAsStringAsync();
        }
      }
    }catch{status=0;}
    if(!IsDisposed && !view.IsDisposed && view.CoreWebView2.Source==Home)
      view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {id=id,status=status,body=body}));
  }
  [System.Runtime.InteropServices.DllImport("user32.dll")]static extern bool SetProcessDPIAware();
  [STAThread]static void Main(){
    SetProcessDPIAware();
    ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    Application.Run(new Dode());
  }
}
