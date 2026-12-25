import java.io.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.languagetool.JLanguageTool;
import org.languagetool.language.AmericanEnglish;
import org.languagetool.rules.RuleMatch;

class CheckEnglish {
 static String encode(String value) {return Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8));}
 public static void main(String[] args) throws Exception {
  var tool=new JLanguageTool(org.languagetool.Languages.getLanguageForShortCode("en-US"));
  var input=new BufferedReader(new InputStreamReader(System.in,StandardCharsets.UTF_8));
  for(String line;(line=input.readLine())!=null;){
   var parts=line.split(" ",2);
   try{
    String text=new String(Base64.getDecoder().decode(parts[1]),StandardCharsets.UTF_8);
    var reply=new StringBuilder("RESULT "+parts[0]);
    for(RuleMatch m:tool.check(text)){
     if(m.getSuggestedReplacements().isEmpty()) continue;
     var category=m.getRule().getCategory().getId().toString();
     if(Set.of("CASING","TYPOGRAPHY","TYPOS","PUNCTUATION","REDUNDANCY").contains(category))continue;
     reply.append(" ").append(m.getFromPos()).append(",").append(m.getToPos()).append(",")
      .append(encode(m.getSuggestedReplacements().get(0))).append(",")
      .append(encode(m.getMessage().replaceAll("<[^>]+>",""))).append(",").append(category);
    }
    System.out.println(reply);
   }catch(Exception ex){System.out.println("ERROR "+parts[0]);}
  }
 }
}

