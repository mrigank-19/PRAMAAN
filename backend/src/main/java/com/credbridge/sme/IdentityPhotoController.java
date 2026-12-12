package com.credbridge.sme;

import com.credbridge.common.Api;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Simulated DigiLocker photo. A real integration would return the owner's photo from their
 * DigiLocker record; here we return an illustrated portrait. It is generated on every request
 * and never written to our database, and the browser is told not to cache it.
 */
@RestController
public class IdentityPhotoController {
    private static final String[] SKIN = {"#F1C9A5", "#E0AC83", "#C68A62", "#A86B47", "#8D5638"};
    private static final String[] HAIR = {"#1F1A17", "#2E2420", "#3B2A22", "#4A3A30"};
    private static final String[] SUIT = {"#2B3A55", "#33363D", "#1F3B36", "#3F3352"};
    private static final String[] BG = {"#E6EBE4", "#E4E8EE", "#ECE7DF", "#E3EAE8"};

    private final JdbcTemplate jdbc;

    public IdentityPhotoController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/api/identity/photo")
    public ResponseEntity<String> photo() {
        UUID smeId = Api.smeId();
        List<Object> verified = jdbc.queryForList("SELECT identity_verified_at FROM smes WHERE id = ?", Object.class, smeId);
        if (verified.isEmpty() || verified.get(0) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Identity not verified yet");
        }
        int h = Math.abs(Api.user().userId().hashCode());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.valueOf("image/svg+xml"))
                .body(portrait(h));
    }

    public static String portrait(int h) {
        String skin = SKIN[h % SKIN.length];
        String hair = HAIR[(h / 7) % HAIR.length];
        String suit = SUIT[(h / 31) % SUIT.length];
        String bg = BG[(h / 131) % BG.length];
        boolean longHair = (h / 977) % 2 == 0;
        boolean glasses = (h / 3011) % 3 == 0;
        String hairBack = longHair
                ? "<path d='M58 92 C52 40 148 40 142 92 L146 168 C130 176 70 176 54 168 Z' fill='" + hair + "'/>"
                : "";
        String hairTop = longHair
                ? "<path d='M62 86 C62 44 138 44 138 86 C126 66 96 62 74 74 C70 78 66 82 62 86 Z' fill='" + hair + "'/>"
                : "<path d='M63 84 C60 46 140 42 137 84 C132 70 120 62 100 62 C82 62 70 68 63 84 Z' fill='" + hair + "'/>";
        String specs = glasses
                ? "<g fill='none' stroke='#2A2A2A' stroke-width='2.2'><rect x='73' y='92' width='22' height='15' rx='6'/>"
                  + "<rect x='105' y='92' width='22' height='15' rx='6'/><path d='M95 98 H105'/></g>"
                : "";
        return "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 240'>"
                + "<rect width='200' height='240' fill='" + bg + "'/>"
                + hairBack
                + "<path d='M30 240 C34 186 66 172 100 172 C134 172 166 186 170 240 Z' fill='" + suit + "'/>"
                + "<path d='M84 172 L100 206 L116 172 Z' fill='#F4F4F2'/>"
                + "<path d='M96 182 L100 214 L104 182 Z' fill='#3A2F2A'/>"
                + "<rect x='88' y='140' width='24' height='36' rx='10' fill='" + skin + "'/>"
                + "<ellipse cx='100' cy='98' rx='38' ry='46' fill='" + skin + "'/>"
                + "<ellipse cx='62' cy='102' rx='6' ry='10' fill='" + skin + "'/>"
                + "<ellipse cx='138' cy='102' rx='6' ry='10' fill='" + skin + "'/>"
                + hairTop
                + "<ellipse cx='84' cy='100' rx='3.4' ry='3.8' fill='#2A211C'/>"
                + "<ellipse cx='116' cy='100' rx='3.4' ry='3.8' fill='#2A211C'/>"
                + "<path d='M77 90 Q84 86 91 89 M109 89 Q116 86 123 90' stroke='" + hair + "' stroke-width='3' fill='none' stroke-linecap='round'/>"
                + specs
                + "<path d='M100 104 Q97 116 101 119' stroke='rgba(0,0,0,0.25)' stroke-width='2' fill='none' stroke-linecap='round'/>"
                + "<path d='M89 128 Q100 135 111 128' stroke='#7A3E34' stroke-width='3' fill='none' stroke-linecap='round'/>"
                + "</svg>";
    }
}
