using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;

namespace TsuventureDesktop
{
    internal static class AccountProxy
    {
        internal static void Serve(Stream stream,string method,string path,Dictionary<string,string> headers,string root,int port)
        {
            try
            {
                if(!(method=="GET"||method=="POST"||method=="PUT"||method=="PATCH"))
                { Reply(stream,405,"{\"detail\":\"Method not allowed\"}",null);return; }
                string origin;
                if(headers.TryGetValue("Origin",out origin)&&origin!="http://127.0.0.1:"+port&&origin!="http://localhost:"+port)
                { Reply(stream,403,"{\"detail\":\"Origin rejected\"}",null);return; }
                int length=0;string lengthText;
                if(headers.TryGetValue("Content-Length",out lengthText)&&(!Int32.TryParse(lengthText,out length)||length<0||length>24*1024*1024))
                { Reply(stream,413,"{\"detail\":\"Request too large\"}",null);return; }
                var config=GameSaves.Json.DeserializeObject(File.ReadAllText(Path.Combine(root,"core","account-service.json"))) as Dictionary<string,object>;
                Uri baseUri=new Uri(Convert.ToString(config["serviceUrl"]));
                if(baseUri.Scheme!="https"&&!(baseUri.Scheme=="http"&&baseUri.IsLoopback))throw new InvalidDataException("Invalid account service.");
                string requestPath=path.Split('?')[0];
                if(!requestPath.StartsWith("/api/",StringComparison.Ordinal)||requestPath.Contains("..")||requestPath.Contains("\\")||requestPath.Contains("%"))
                { Reply(stream,400,"{\"detail\":\"Invalid path\"}",null);return; }
                var request=(HttpWebRequest)WebRequest.Create(new Uri(baseUri,path));
                ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
                request.Method=method;request.Timeout=20000;request.ReadWriteTimeout=20000;request.AllowAutoRedirect=false;
                request.ContentType="application/json";request.ServicePoint.Expect100Continue=false;
                foreach(string name in new[]{"Cookie","X-CSRF-Token","X-Requested-With"})
                { string value;if(headers.TryGetValue(name,out value))request.Headers[name]=value; }
                if(method!="GET")
                {
                    request.ContentLength=length;
                    using(Stream output=request.GetRequestStream())
                    {
                        byte[] buffer=new byte[65536];int remaining=length;
                        while(remaining>0){int count=stream.Read(buffer,0,Math.Min(buffer.Length,remaining));if(count<=0)throw new IOException("Incomplete request.");output.Write(buffer,0,count);remaining-=count;}
                    }
                }
                HttpWebResponse response;
                try{response=(HttpWebResponse)request.GetResponse();}
                catch(WebException error){response=error.Response as HttpWebResponse;if(response==null)throw;}
                using(response)
                using(var input=new StreamReader(response.GetResponseStream(),Encoding.UTF8))
                    Reply(stream,(int)response.StatusCode,input.ReadToEnd(),response.Headers.GetValues("Set-Cookie"));
            }
            catch(Exception error)
            {
                try{string log=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Tsuventure","accounts.log");Directory.CreateDirectory(Path.GetDirectoryName(log));File.AppendAllText(log,DateTime.UtcNow.ToString("O")+" "+error.GetType().Name+" "+error.Message+Environment.NewLine);}catch{}
                if(error is IOException||error is WebException||error is ArgumentException||error is InvalidDataException)
                    Reply(stream,503,"{\"detail\":\"Máy chủ tài khoản chưa sẵn sàng. Hãy kiểm tra kết nối mạng.\"}",null);
                else throw;
            }
        }
        static void Reply(Stream stream,int code,string json,string[] cookies)
        {
            byte[] data=Encoding.UTF8.GetBytes(json);var header=new StringBuilder();
            header.Append("HTTP/1.1 ").Append(code).Append(" Response\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Length: ").Append(data.Length).Append("\r\nConnection: close\r\n");
            if(cookies!=null)foreach(string cookie in cookies)header.Append("Set-Cookie: ").Append(cookie.Replace("; Secure","").Replace("; secure","")).Append("\r\n");
            header.Append("\r\n");byte[] bytes=Encoding.ASCII.GetBytes(header.ToString());stream.Write(bytes,0,bytes.Length);stream.Write(data,0,data.Length);
        }
    }
}
