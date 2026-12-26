package com.riseai.integration;

import com.riseai.dto.request.LoginRequest;
import com.riseai.enums.Role;
import com.riseai.service.AuthService;
import com.riseai.support.AbstractMySqlIntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.*;
import java.util.Random;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.DEFINED_PORT,properties={"server.port=8396","server.address=127.0.0.1"})
class ImageHttpTest extends AbstractMySqlIntegrationTest {
    @Autowired AuthService auth;
    @Test
    void realUpload() throws Exception {
        var owner = user(Role.CAMPAIGN_CREATOR);
        var campaign = campaignService.create(owner, campaignRequest(verifiedOrganization(owner,user(Role.ADMIN)),1000000)).id();
        String token = auth.login(new LoginRequest(owner.email(), PASSWORD)).accessToken();
        var pic = new BufferedImage(1120, 660,BufferedImage.TYPE_INT_RGB);
        var rnd = new Random(45);
        for(int y=0;y<pic.getHeight();y++) for(int x=0;x<pic.getWidth();x++) pic.setRGB(x,y,rnd.nextInt());
        var out = new ByteArrayOutputStream();
        ImageIO.write(pic,"png",out);
        assertThat(out.size()).isGreaterThan(2*1024*1024);
        var client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
        for (int expected : new int[]{201,413}) {
            byte[] data = expected==201 ? out.toByteArray() : new byte[5242881];
            var body = HttpRequest.BodyPublishers.concat(
                HttpRequest.BodyPublishers.ofString("--BOUND\r\nContent-Disposition: form-data; name=\"file\"; filename=\"x.png\"\r\nContent-Type: image/png\r\n\r\n"),
                HttpRequest.BodyPublishers.ofByteArray(data),HttpRequest.BodyPublishers.ofString("\r\n--BOUND--\r\n"));
            var req = HttpRequest.newBuilder(URI.create("http://127.0.0.1:8395/api/v1/campaigns/"+campaign+"/milestone-images"))
                  .header("Content-Type","multipart/form-data; boundary=BOUND").header("Authorization","Bearer "+token).POST(body).build();
            var response=client.send(req,HttpResponse.BodyHandlers.ofString());
            System.out.println("Image HTTP bytes="+data.length+" response="+response.statusCode());
            assertThat(response.statusCode()).as(response.body()).isEqualTo(expected);
        }
    }
}
