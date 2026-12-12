package com.credbridge.sme;

import com.credbridge.common.Api;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class MarketplaceController {
    private final MarketplaceService marketplace;

    public MarketplaceController(MarketplaceService marketplace) {
        this.marketplace = marketplace;
    }

    @GetMapping("/api/marketplace")
    public Map<String, Object> marketplace() {
        return marketplace.view(Api.smeId());
    }
}
