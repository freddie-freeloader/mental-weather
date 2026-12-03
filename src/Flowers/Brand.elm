module Flowers.Brand exposing (view)

{-| The mark and the two-line name in the top bar.

@docs view

-}

import Html exposing (Html, button, span, text)
import Html.Attributes exposing (class, type_)
import Html.Events exposing (onClick)


{-| `mark` is the app's own drawing. Pansies passes a pansy. Rosemaries can pass a sprig.
-}
view :
    { onPress : msg
    , mark : Html msg
    , kicker : String
    , title : String
    }
    -> Html msg
view config =
    button [ type_ "button", class "brand", onClick config.onPress ]
        [ config.mark
        , span [ class "brand-copy" ]
            [ span [ class "brand-kicker" ] [ text config.kicker ]
            , span [ class "brand-title" ] [ text config.title ]
            ]
        ]
