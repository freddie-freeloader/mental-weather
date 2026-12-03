module Flowers.WaxSeal exposing (button, dot)

{-| Wax seal pieces shared by letters.

@docs button, dot

-}

import Html exposing (Html, span, text)
import Html.Attributes exposing (attribute, class, type_)


{-| A seal the person can press. `mark` sits in the wax. `caption` is the word under it.
-}
button : List (Html.Attribute msg) -> Html msg -> String -> Html msg
button attrs mark caption =
    Html.button (type_ "button" :: class "seal-button" :: attrs)
        [ span [ class "seal-wax", attribute "aria-hidden" "true" ] [ mark ]
        , span [ class "seal-caption" ] [ text caption ]
        ]


{-| The small wax dot on a letter card.
-}
dot : Html msg
dot =
    span [ class "wax-dot", attribute "aria-hidden" "true" ] []
